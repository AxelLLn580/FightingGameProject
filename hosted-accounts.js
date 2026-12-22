"use strict";

const express = require("express");
const { Pool } = require("pg");
const { randomBytes, scrypt, timingSafeEqual, createHash } = require("node:crypto");
const { promisify } = require("node:util");
const { bindings, BINDABLE_KEY } = require("./public/game.js");

const deriveKey = promisify(scrypt);
const sessionSeconds = 7 * 24 * 60 * 60;
const actions = Object.keys(bindings[0]);
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

function hostedAccounts(connectionString) {
  const pool = new Pool({ connectionString, max: 3, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000 });
  const router = express.Router();
  const loginAttempts = new Map();
  let schemaReady;

  function prepareSchema() {
    if (!schemaReady) {
      schemaReady = (async () => {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          await client.query("SELECT pg_advisory_xact_lock(18392417)");
          await client.query(`
            CREATE TABLE IF NOT EXISTS fv_accounts (
              player_key TEXT PRIMARY KEY, name TEXT NOT NULL,
              salt TEXT NOT NULL, password_hash TEXT NOT NULL, layout JSONB,
              wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS fv_sessions (
              token_hash TEXT PRIMARY KEY,
              player_key TEXT NOT NULL REFERENCES fv_accounts(player_key) ON DELETE CASCADE,
              expires_at TIMESTAMPTZ NOT NULL
            );
          `);
          await client.query("COMMIT");
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      })().catch((error) => { schemaReady = null; throw error; });
    }
    return schemaReady;
  }

  function sessionToken(request) {
    return /(?:^|; )session=([a-f0-9]{64})/.exec(request.headers.cookie ?? "")?.[1];
  }

  const cookieOptions = { httpOnly: true, sameSite: "strict", secure: true, path: "/" };
  const publicFields = (row) => ({ name: row.name, wins: row.wins, losses: row.losses, matches: row.wins + row.losses });
  router.use(express.json({ limit: "8kb" }));
  router.use((request, response, next) => {
    response.set("Cache-Control", "no-store");
    if (request.method === "POST" && (request.headers["sec-fetch-site"] === "cross-site" || !request.is("application/json"))) {
      return response.status(403).json({ error: "Send same-site requests as JSON." });
    }
    next();
  });

  router.post(["/register", "/login"], async (request, response) => {
    const now = Date.now();
    const address = request.ip;
    for (const [key, entry] of loginAttempts) if (entry.expires <= now) loginAttempts.delete(key);
    const attempt = loginAttempts.get(address) ?? { count: 0, expires: now + 60000 };
    if (attempt.count >= 10) return response.status(429).json({ error: "Try again in a minute." });
    attempt.count++;
    loginAttempts.set(address, attempt);

    const { name, password } = request.body ?? {};
    const playerName = typeof name === "string" ? name.trim() : "";
    if (!/^[a-z0-9_]{3,24}$/i.test(playerName) || typeof password !== "string" || password.length < 8 || password.length > 128) {
      return response.status(400).json({ error: "Use a 3–24 character name with letters, numbers or underscores, and an 8–128 character password." });
    }
    await prepareSchema();
    const key = playerName.toLowerCase();
    const register = request.path === "/register";
    const { rows: [existing] } = await pool.query("SELECT * FROM fv_accounts WHERE player_key = $1", [key]);
    const salt = register || !existing ? randomBytes(16).toString("hex") : existing.salt;
    const hash = await deriveKey(password, salt, 64);
    let account = existing;
    if (register) {
      const result = await pool.query(`
        INSERT INTO fv_accounts (player_key, name, salt, password_hash) VALUES ($1, $2, $3, $4)
        ON CONFLICT DO NOTHING RETURNING name, wins, losses, layout
      `, [key, playerName, salt, hash.toString("hex")]);
      [account] = result.rows;
      if (!account) return response.status(409).json({ error: "That player name is already in use." });
    } else if (!account || !timingSafeEqual(hash, Buffer.from(account.password_hash, "hex"))) {
      return response.status(401).json({ error: "Player name or password is incorrect." });
    }
    const token = randomBytes(32).toString("hex");
    const oldToken = sessionToken(request);
    await pool.query("DELETE FROM fv_sessions WHERE expires_at <= NOW() OR token_hash = $1", [oldToken ? tokenHash(oldToken) : null]);
    await pool.query("INSERT INTO fv_sessions VALUES ($1, $2, $3)",
      [tokenHash(token), key, new Date(now + sessionSeconds * 1000)]);
    response.cookie("session", token, { ...cookieOptions, maxAge: sessionSeconds * 1000 });
    return response.json({ ...publicFields(account), layout: account.layout });
  });

  router.post("/layout", async (request, response) => {
    const token = sessionToken(request);
    if (!token) return response.status(401).json({ error: "Log in to save your controls." });
    const layout = request.body?.layout;
    const codes = Array.isArray(layout) && layout.length === 2
      ? layout.flatMap((player) => actions.map((key) => player?.[key])) : [];
    if (codes.length !== actions.length * 2 || new Set(codes).size !== codes.length
      || codes.some((code) => typeof code !== "string" || !BINDABLE_KEY.test(code))) {
      return response.status(400).json({ error: "Invalid keyboard layout." });
    }
    await prepareSchema();
    const clean = layout.map((player) => Object.fromEntries(actions.map((key) => [key, player[key]])));
    const result = await pool.query(`
      UPDATE fv_accounts SET layout = $1::jsonb WHERE player_key = (
        SELECT player_key FROM fv_sessions WHERE token_hash = $2 AND expires_at > NOW()
      )
    `, [JSON.stringify(clean), tokenHash(token)]);
    if (!result.rowCount) return response.status(401).json({ error: "Log in to save your controls." });
    return response.json({});
  });

  router.post("/logout", async (request, response) => {
    const token = sessionToken(request);
    if (token) {
      await prepareSchema();
      await pool.query("DELETE FROM fv_sessions WHERE token_hash = $1", [tokenHash(token)]);
    }
    response.clearCookie("session", cookieOptions).json({});
  });

  router.get("/leaderboard", async (_request, response) => {
    await prepareSchema();
    const { rows } = await pool.query("SELECT name, wins, losses FROM fv_accounts ORDER BY wins DESC, losses, name");
    response.json(rows.map(publicFields));
  });
  router.post("/online", (_request, response) => {
    response.status(503).json({ error: "Online matchmaking requires a connected game server." });
  });
  router.use((error, _request, response, _next) => {
    if (error.type === "entity.too.large") return response.status(413).json({ error: "The request is too large." });
    if (error.type === "entity.parse.failed") return response.status(400).json({ error: "The request contains malformed JSON." });
    return response.status(503).json({ error: "The account database could not be reached." });
  });
  return router;
}

module.exports = { hostedAccounts };
