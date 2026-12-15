import http from "node:http";
import { readFile, rename, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { buildSite, writeSite } from "../build.mjs";
import { servePreview } from "../preview.mjs";

const port = Number(process.env.LOTTOPICK_EDITOR_PORT ?? 46175);
const address = "127.0.0.1:" + port;
const origin = "http://" + address;
const contentFile = new URL("../content.json", import.meta.url);
const pendingFile = new URL("../content.json.pending", import.meta.url);
const assets = {
  "/__editor/": ["index.html","text/html; charset=utf-8"],
  "/__editor/editor.js": ["editor.js","text/javascript; charset=utf-8"],
  "/__editor/editor.css": ["editor.css","text/css; charset=utf-8"]
};
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = (res,status,body) => res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}).end(JSON.stringify(body));
let saving = false;

async function save(req,res) {
  if (req.headers.origin !== origin || req.headers["content-type"] !== "application/json") return json(res,403,{error:"편집기에서 다시 시도해 주세요."});
  if (saving) return json(res,409,{error:"다른 저장이 진행 중입니다. 잠시 후 다시 시도해 주세요."});
  saving = true;
  try {
    const chunks = [];
    let length = 0;
    for await (const bytes of req) {
      length += bytes.length;
      if (length > 256_000) return json(res,413,{error:"저장할 내용이 너무 깁니다."});
      chunks.push(bytes);
    }
    const {revision, edits} = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const original = await readFile(contentFile);
    if (hash(original) !== revision) return json(res,409,{error:"다른 곳에서 문구가 바뀌었습니다. 수정 중인 내용을 복사한 뒤 페이지를 새로고침해 주세요."});
    if (!Array.isArray(edits) || !edits.length) return json(res,400,{error:"수정된 문구가 없습니다."});
    const copy = JSON.parse(original);
    for (const {path,value} of edits) {
      if (!Array.isArray(path) || !path.length || typeof value !== "string" || !value.trim() || value.length > 4000) {
        return json(res,400,{error:"문구는 1자 이상, 4,000자 이하로 입력해 주세요."});
      }
      let parent = copy;
      for (const key of path.slice(0,-1)) {
        parent = parent && Object.hasOwn(parent,key) ? parent[key] : null;
      }
      const key = path.at(-1);
      if (!parent || typeof parent !== "object" || !Object.hasOwn(parent,key) || typeof parent[key] !== "string" || key === "slug") {
        return json(res,400,{error:"수정할 문구를 찾을 수 없습니다."});
      }
      const tokens = [...new Set(parent[key].match(/\{\w+\}/g) ?? [])];
      if (tokens.some(token => !value.includes(token))) return json(res,400,{error:"문구 안의 자동 입력 항목을 유지해 주세요. " + tokens.join(", ")});
      if (key === "sheetName" && (value.length > 31 || /[\\/?*\[\]:]/.test(value) || value.startsWith("'") || value.endsWith("'"))) {
        return json(res,400,{error:"엑셀 시트 이름은 특수문자 없이 31자 이내로 입력해 주세요."});
      }
      parent[key] = value;
    }
    const serialized = JSON.stringify(copy,null,2) + "\n";
    const pages = buildSite(copy);
    await writeFile(pendingFile,serialized);
    await rename(pendingFile,contentFile);
    writeSite(pages);
    return json(res,200,{revision:hash(serialized)});
  } finally {
    saving = false;
  }
}

http.createServer(async (req,res) => {
  try {
    if (req.headers.host !== address) return res.writeHead(403).end();
    const {pathname} = new URL(req.url,origin);
    if (pathname === "/__editor/content") {
      if (req.method === "PUT") return await save(req,res);
      if (req.method !== "GET") return res.writeHead(405).end();
      const bytes = await readFile(contentFile);
      return json(res,200,{copy:JSON.parse(bytes),revision:hash(bytes)});
    }
    if (req.method === "GET" && Object.hasOwn(assets,pathname)) {
      const [file,type] = assets[pathname];
      const bytes = await readFile(new URL(file,import.meta.url));
      return res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}).end(bytes);
    }
    return await servePreview(req,res,{analytics:false});
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) return json(res,500,{error:"편집 내용을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요."});
    res.end();
  }
}).listen(port,"127.0.0.1",() => console.log("LottoPick copy editor " + origin + "/__editor/"));
