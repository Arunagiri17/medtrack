// Serves the static build and forwards /api to the API, so browser tests run on one origin.
// Used for end-to-end tests only; production uses GitHub Pages and CloudFront.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";

const root = resolve(process.env.OUT_DIR ?? join(import.meta.dirname, "..", "out"));
const target = (process.env.API_TARGET ?? "http://localhost:8000").replace(/\/$/, "");
const port = Number(process.env.PORT ?? 3100);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".txt": "text/plain",
  ".json": "application/json",
  ".woff2": "font/woff2",
};

async function proxy(req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const headers = { "x-origin-verify": process.env.ORIGIN_SECRET ?? "" };
  for (const name of ["cookie", "content-type"]) {
    if (req.headers[name]) headers[name] = req.headers[name];
  }
  const response = await fetch(target + req.url.slice("/api".length), {
    method: req.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
  res.statusCode = response.status;
  res.setHeader("content-type", response.headers.get("content-type") ?? "application/json");
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    proxy(req, res).catch((error) => {
      console.error(error);
      res.writeHead(502, { "content-type": "application/json" }).end('{"detail":"API unreachable"}');
    });
    return;
  }
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file) && file.includes("__next.")) {
    // Next.js on Windows writes these page-data files as nested folders instead of dotted names.
    const [folder, name] = file.split("__next.");
    file = join(folder, `__next.${name.replace(/\.txt$/, "").replaceAll(".", sep)}.txt`);
  }
  if (!file.startsWith(root + sep) || !existsSync(file)) {
    res.writeHead(404).end("Not found");
    return;
  }
  res.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`http://localhost:${port} -> ${target}`));
