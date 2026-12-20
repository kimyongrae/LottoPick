import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { adSenseScript } from "./build.mjs";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const mime = { ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript", ".xml":"application/xml", ".txt":"text/plain", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
const redirects = new Map((await readFile(resolve(root,"_redirects"),"utf8")).trim().split(/\r?\n/).map(line => line.split(/\s+/).slice(0,2)));
// Emulate edge injection only in preview. A test token and a local endpoint keep preview visits separate.
const beacon = `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" crossorigin="anonymous" data-cf-beacon='{"token":"00000000000000000000000000000000","version":"2024.11.0","spa":false}'></script>`;

export async function servePreview(req,res,{analytics = true} = {}) {
  try {
    const url = new URL(req.url,"http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    if (analytics && pathname === "/cdn-cgi/rum" && req.method === "POST") {
      req.resume();
      console.log("Local Web Analytics beacon received");
      res.writeHead(204).end();
      return;
    }
    if (!["GET","HEAD"].includes(req.method)) return res.writeHead(405).end();
    if (redirects.has(pathname)) return res.writeHead(301,{Location:redirects.get(pathname) + url.search}).end();
    const file = resolve(root,"." + pathname + (pathname.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(resolve(root) + sep) || !mime[extname(file)]) return res.writeHead(404).end();
    const bytes = await readFile(file);
    let body = bytes;
    if (extname(file) === ".html") {
      // Keep live ads out of the local preview and copy editor.
      body = bytes.toString().replace(adSenseScript, "");
      if (analytics) body = body.replace("</body>", beacon + "</body>");
    }
    res.writeHead(200,{"Content-Type":mime[extname(file)],"Cache-Control":"no-store","X-Robots-Tag":"noindex"}).end(body);
  } catch {
    res.writeHead(404).end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  http.createServer((req,res) => servePreview(req,res))
    .listen(4174,"0.0.0.0",()=>console.log("Local LottoPick preview listening on port 4174"));
}
