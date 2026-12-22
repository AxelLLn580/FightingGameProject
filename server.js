"use strict";

const express = require("express");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { fighter, step, bindings, BINDABLE_KEY, findMove } = require("./public/game.js");
const { hostedAccounts } = require("./hosted-accounts.js");

const hashPassword = promisify(scrypt);
const SESSION_AGE = 7 * 24 * 60 * 60 * 1000;
const INPUT_TIMEOUT = 15000;
const ROUND_TIME = 99 * 60;
const actions = Object.keys(bindings[0]);

function createApp(localHandler) {
  const app = express();
  const database = !localHandler && !process.env.GAME_SERVER_URL
    && (process.env.DATABASE_URL || process.env.POSTGRES_URL);
  app.disable("x-powered-by");
  app.get(["/", "/index.html"], (_request, response) => {
    response.type("html").send(fs.readFileSync(path.join(__dirname, "public", "index.html")));
  });
  app.get("/game.js", (_request, response) => {
    response.type("js").send(fs.readFileSync(path.join(__dirname, "public", "game.js")));
  });
  app.get("/styles.css", (_request, response) => {
    response.type("css").send(fs.readFileSync(path.join(__dirname, "public", "styles.css")));
  });
  app.get("/healthz", (_request, response) => response.json({ status: "ok" }));
  app.get("/api/capabilities", (_request, response) => {
    const online = Boolean(localHandler || process.env.GAME_SERVER_URL);
    response.set("Cache-Control", "no-store").json({ accounts: online || Boolean(database), online });
  });
  app.post("/api/move-lookup", express.json({ limit: "512b" }), (request, response) => {
    if (!request.is("application/json")) {
      return response.status(415).json({ error: "Send the move name as JSON." });
    }
    const body = request.body;
    if (!body || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.move !== "string") {
      return response.status(400).json({ error: "Enter a move name." });
    }
    const moveName = body.move.trim();
    if (!moveName) return response.status(400).json({ error: "Enter a move name." });
    if (moveName.length > 48) return response.status(413).json({ error: "Use a move name of 48 characters or fewer." });
    const move = findMove(moveName);
    if (!move) return response.status(404).json({ error: "No matching move. Try Light Punch or EX Dragon Punch." });
    return response.json(move);
  });
  if (database) app.use("/api", hostedAccounts(database));
  app.use("/api", async (request, response, next) => {
    if (localHandler) return next();
    const upstream = process.env.GAME_SERVER_URL;
    if (!upstream) return response.status(503).json({ error: "The account and online server is unavailable. Offline play and move lookup are available." });
    try {
      const headers = { "Content-Type": "application/json" };
      if (request.headers.cookie) headers.cookie = request.headers.cookie;
      if (request.headers["sec-fetch-site"]) headers["sec-fetch-site"] = request.headers["sec-fetch-site"];
      const body = [];
      let length = 0;
      for await (const chunk of request) {
        length += chunk.length;
        if (length > 8192) return response.status(413).json({ error: "The request is too large." });
        body.push(chunk);
      }
      const result = await fetch(new URL(request.originalUrl, upstream), {
        method: request.method, headers,
        body: request.method === "GET" || request.method === "HEAD" ? undefined : Buffer.concat(body),
        redirect: "error", signal: AbortSignal.timeout(5000),
      });
      const cookie = result.headers.get("set-cookie");
      if (cookie) response.set("Set-Cookie", cookie);
      response.set("Cache-Control", "no-store").status(result.status).type("json").send(await result.text());
    } catch {
      response.status(502).json({ error: "The online server could not be reached." });
    }
  });
  if (localHandler) app.use(localHandler);
  app.use((_request, response) => response.status(404).json({ error: "Page not found." }));
  app.use((error, _request, response, _next) => {
    if (error.type === "entity.too.large") {
      return response.status(413).json({ error: "The request is too large." });
    }
    return response.status(400).json({ error: "The request contains malformed JSON." });
  });
  return app;
}

function createServer(dataDir = path.join(__dirname, "data")) {
  const file = path.join(dataDir, "accounts.json");
  const accounts = new Map(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : []);
  const sessions = new Map();
  const attempts = new Map();
  const queue = new Map();
  const matches = new Set();
  const playerMatches = new Map();

  function save() {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(file + ".tmp", JSON.stringify([...accounts]), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
  }
  function publicAccount(account) {
    return { name: account.name, matches: account.wins + account.losses, wins: account.wins, losses: account.losses };
  }
  function json(response, status, payload) {
    response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify(payload));
  }
  async function readBody(request) {
    let body = "";
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 8192) throw new Error("Request too large.");
    }
    return JSON.parse(body || "{}");
  }
  function setSession(request, response, id, age) {
    const secure = request.socket.encrypted || process.env.SECURE_COOKIES === "1" ? "; Secure" : "";
    response.setHeader("Set-Cookie", `session=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`);
  }
  function startRound(match) {
    const charge = match.players?.map((player) => player.cancelCharge) ?? [0, 0];
    match.players = [fighter(825, "#72b9ff", 1), fighter(975, "#ffab67", -1)];
    match.players.forEach((player, index) => { player.cancelCharge = charge[index]; });
    match.countdown = 180;
    match.time = ROUND_TIME;
    match.result = null;
    match.breakTicks = 0;
    match.inputs.forEach((input) => { input.held.clear(); input.pressed.clear(); });
  }
  function finishMatch(match, winner, suffix = "WINS THE MATCH") {
    if (match.finished) return;
    match.finished = Date.now();
    match.result = `${accounts.get(match.names[winner]).name} ${suffix}`;
    accounts.get(match.names[winner]).wins++;
    accounts.get(match.names[1 - winner]).losses++;
    save();
  }
  function removeMatch(match) {
    matches.delete(match);
    match.names.forEach((name) => {
      if (playerMatches.get(name) === match) playerMatches.delete(name);
    });
  }
  function tickMatches() {
    const now = Date.now();
    for (const [name, time] of queue) if (now - time > INPUT_TIMEOUT) queue.delete(name);
    for (const match of matches) {
      if (match.finished) {
        if (now - match.finished > 60000) removeMatch(match);
        continue;
      }
      const missing = match.inputs.map((input) => now - input.lastSeen > INPUT_TIMEOUT);
      if (missing[0] && missing[1]) { removeMatch(match); continue; }
      if (missing.includes(true)) { finishMatch(match, missing[0] ? 1 : 0, "WINS BY DISCONNECT"); continue; }
      if (match.countdown > 0) { match.countdown--; continue; }
      if (match.result) {
        if (--match.breakTicks <= 0) startRound(match);
        continue;
      }
      const held = new Set(match.inputs.flatMap((input) => [...input.held]));
      const pressed = new Set(match.inputs.flatMap((input) => [...input.pressed]));
      match.inputs.forEach((input) => input.pressed.clear());
      step(match.players, held, pressed, false);
      match.time--;
      if (match.time > 0 && match.players.every((player) => player.health > 0)) continue;
      const [one, two] = match.players;
      if (one.health === two.health) {
        match.result = "ROUND DRAW";
      } else {
        const winner = one.health > two.health ? 0 : 1;
        if (++match.wins[winner] === 2) { finishMatch(match, winner); continue; }
        match.result = `${accounts.get(match.names[winner]).name} WINS THE ROUND`;
      }
      match.breakTicks = 90;
    }
  }
  function snapshot(match, index) {
    const players = match.players.map(({ attack, grabbed, projectiles, delayedPresses, ...player }) => ({
      ...player,
      attack: attack && { ...attack, grabTarget: undefined },
      grabbed: grabbed && { frames: grabbed.frames },
      projectiles: projectiles.map(({ attack: shotAttack, ...shot }) => ({
        ...shot, attack: { move: shotAttack.move },
      })),
    }));
    return { players, index, wins: match.wins, countdown: match.countdown * 1000 / 60,
      result: match.result, finished: Boolean(match.finished), seconds: Math.ceil(match.time / 60),
      names: match.names.map((name) => accounts.get(name).name) };
  }
  function online(name, body) {
    let match = playerMatches.get(name);
    if (body?.leave) {
      queue.delete(name);
      if (match && !match.finished) finishMatch(match, 1 - match.names.indexOf(name), "WINS BY FORFEIT");
      if (match) playerMatches.delete(name);
      return {};
    }
    if (!match) {
      queue.set(name, Date.now());
      const other = [...queue.keys()].find((key) => key !== name);
      if (!other) return { waiting: true };
      queue.delete(name);
      queue.delete(other);
      match = { names: [other, name], wins: [0, 0],
        inputs: [0, 1].map(() => ({ held: new Set(), pressed: new Set(), lastSeen: Date.now() })) };
      startRound(match);
      matches.add(match);
      match.names.forEach((key) => playerMatches.set(key, match));
    }
    const index = match.names.indexOf(name);
    const input = match.inputs[index];
    input.lastSeen = Date.now();
    const codes = (keys) => Array.isArray(keys) ? keys.filter((key) => actions.includes(key)).map((key) => bindings[index][key]) : [];
    if (!match.countdown && !match.result) {
      input.held = new Set(codes(body?.held));
      for (const code of codes(body?.pressed)) input.pressed.add(code);
    }
    return snapshot(match, index);
  }

  const server = http.createServer(createApp(async (request, response) => {
    try {
      const route = new URL(request.url, "http://localhost").pathname;
      const method = request.method;
      if (method === "GET" && route === "/api/leaderboard") {
        const rows = [...accounts.values()].map(publicAccount)
          .sort((a, b) => b.wins - a.wins || a.losses - b.losses || a.name.localeCompare(b.name));
        return json(response, 200, rows);
      }
      if (method === "POST" && (request.headers["sec-fetch-site"] === "cross-site"
        || !request.headers["content-type"]?.startsWith("application/json"))) {
        return json(response, 403, { error: "Cross-site requests are unavailable." });
      }
      const sessionId = /(?:^|; )session=([a-f0-9]{64})/.exec(request.headers.cookie ?? "")?.[1];
      const session = sessions.get(sessionId);
      const account = session && session.expires > Date.now() ? accounts.get(session.name) : null;
      if (method === "POST" && (route === "/api/register" || route === "/api/login")) {
        const ip = request.socket.remoteAddress;
        const now = Date.now();
        const recent = (attempts.get(ip) ?? []).filter((time) => now - time < 60000);
        if (recent.length >= 10) return json(response, 429, { error: "Try again in a minute." });
        attempts.set(ip, [...recent, now]);
        const body = await readBody(request);
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const password = body?.password;
        if (!/^[a-z0-9_]{3,24}$/i.test(name) || typeof password !== "string" || password.length < 8 || password.length > 128) {
          return json(response, 400, { error: "Use a 3–24 character name (letters, numbers, underscores) and an 8–128 character password." });
        }
        const key = name.toLowerCase();
        const register = route === "/api/register";
        let record = accounts.get(key);
        const salt = record?.salt ?? randomBytes(16).toString("hex");
        const hash = await hashPassword(password, salt, 64);
        if (register) {
          if (accounts.has(key)) return json(response, 409, { error: "That player name is already in use." });
          record = { name, salt, hash: hash.toString("hex"), wins: 0, losses: 0, layout: null };
          accounts.set(key, record);
          save();
        } else if (!record || !timingSafeEqual(hash, Buffer.from(record.hash, "hex"))) {
          return json(response, 401, { error: "Player name or password is incorrect." });
        }
        const id = randomBytes(32).toString("hex");
        if (sessionId) sessions.delete(sessionId);
        sessions.set(id, { name: key, expires: now + SESSION_AGE });
        setSession(request, response, id, SESSION_AGE / 1000);
        return json(response, 200, { ...publicAccount(record), layout: record.layout });
      }
      if (method === "POST" && route === "/api/logout") {
        if (account) online(session.name, { leave: true });
        sessions.delete(sessionId);
        setSession(request, response, "", 0);
        return json(response, 200, {});
      }
      if (method === "POST" && ["/api/layout", "/api/online"].includes(route)) {
        if (!account) return json(response, 401, { error: "Log in to use this feature." });
        const body = await readBody(request);
        if (route === "/api/online") return json(response, 200, online(session.name, body));
        const layout = body?.layout;
        const codes = Array.isArray(layout) && layout.length === 2
          ? layout.flatMap((player) => actions.map((key) => player?.[key])) : [];
        if (codes.length !== actions.length * 2 || new Set(codes).size !== codes.length
          || codes.some((code) => typeof code !== "string" || !BINDABLE_KEY.test(code))) {
          return json(response, 400, { error: "Invalid keyboard layout." });
        }
        account.layout = layout.map((player) => Object.fromEntries(actions.map((key) => [key, player[key]])));
        save();
        return json(response, 200, {});
      }
      return json(response, 404, { error: "Page not found." });
    } catch (error) {
      return json(response, 400, { error: "Could not complete the request." });
    }
  }));
  const timer = setInterval(tickMatches, 1000 / 60);
  timer.unref();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, session] of sessions) if (session.expires <= now) sessions.delete(key);
    for (const [key, list] of attempts) if (now - list.at(-1) >= 60000) attempts.delete(key);
  }, 60000);
  cleanup.unref();
  server.on("close", () => { clearInterval(timer); clearInterval(cleanup); });
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT ?? 8080);
  createServer().listen(port, () => console.log(`Fighting-Verse listening on port ${port}`));
}
module.exports = createApp();
module.exports.createServer = createServer;
