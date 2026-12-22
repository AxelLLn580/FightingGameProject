"use strict";

const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const { findMove } = require("./game.js");

function createApp(localHandler) {
  const app = express();
  app.disable("x-powered-by");
  app.get(["/", "/index.html"], (_request, response) => {
    response.type("html").send(fs.readFileSync(path.join(__dirname, "index.html")));
  });
  app.get("/game.js", (_request, response) => {
    response.type("js").send(fs.readFileSync(path.join(__dirname, "game.js")));
  });
  app.get("/healthz", (_request, response) => response.json({ status: "ok" }));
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

module.exports = createApp();
module.exports.createApp = createApp;
