"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const responsesDir = path.join(root, "responses");
const port = Number(process.env.PORT || 3000);

fs.mkdirSync(responsesDir, { recursive: true });

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8"
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

const server = http.createServer((request, response) => {
  if (request.method === "POST" && request.url === "/api/rsvp") {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 100000) {
        request.destroy();
      }
    });

    request.on("end", () => {
      try {
        const data = JSON.parse(body);
        if (!data.name || !data.email || !data.attendance) {
          sendJson(response, 400, { error: "Name, email, and attendance are required." });
          return;
        }

        const safeName = data.name.replace(/[^a-z0-9_-]/gi, "-").slice(0, 50).toLowerCase();
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const fileName = `${timestamp}-${safeName || "guest"}.json`;
        const record = {
          id: `${timestamp}-${safeName || "guest"}`,
          name: String(data.name).trim(),
          email: String(data.email).trim(),
          attendance: String(data.attendance).trim(),
          guests: Number(data.guests) || 1,
          message: String(data.message || "").trim(),
          submittedAt: new Date().toISOString()
        };

        fs.writeFileSync(path.join(responsesDir, fileName), JSON.stringify(record, null, 2), { flag: "wx" });
        sendJson(response, 201, { success: true, id: record.id });
      } catch (error) {
        sendJson(response, 400, { error: "Invalid response." });
      }
    });
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch (error) {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }

  const requestedPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(root, requestedPath);

  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(port, () => {
  console.log(`Birthday invitation running at http://localhost:${port}`);
  console.log(`RSVP responses are stored in ${responsesDir}`);
});
