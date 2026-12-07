import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createHash } from "node:crypto";
import Lotto from "../dist/lotto.js";
import { labels, pages } from "./content.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
function assetUrl(name) {
  const hash = createHash("sha256").update(readFileSync(join(root, "dist", name))).digest("hex");
  return "/" + name + "?v=" + hash.slice(0, 12);
}
const origin = "https://lottopick.dayrvia.com";
const languages = ["ko", "en"];
const pathFor = (lang, page) => (lang === "ko" ? "/" : "/en/") + page.slug;
const esc = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const template = name => readFileSync(join(root, "site", name + ".html"), "utf8");
const symbols = template("symbols"), picker = template("picker"), hero = template("hero");
const render = (html, copy) => html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!(key in copy)) throw new Error("Missing translation: " + key);
  return esc(copy[key]);
});
const urls = [];
for (const lang of languages) {
  const other = lang === "ko" ? "en" : "ko";
  for (const [feature, page] of Object.entries(pages)) {
    const c = page[lang], l = labels[lang], path = pathFor(lang, page), url = origin + path;
    const isGenerator = feature === "generator";
    const scripts = ["lotto", ...(isGenerator ? ["app"] : []), "results"];
    const nav = Object.values(pages).map(p => `<a href="${pathFor(lang,p)}"${p === page ? ' aria-current="page"' : ''}>${p[lang].nav}</a>`).join("\n");
    const verify = process.env.GOOGLE_SITE_VERIFICATION;
    const archive = feature === "results" ? `<section class="card guide"><h2>${l.archived}</h2>
      <table><caption>${lang === "ko" ? "추첨일 기준 과거 회차 기록 · 회차를 누르면 동행복권 공식 결과가 열립니다." : "Archived by draw date. Select a draw to see the official DongHang Lottery result."}</caption><thead><tr><th>${l.draw}</th><th>${l.main}</th><th>${l.bonus}</th></tr></thead><tbody>
      ${Lotto.snapshots.map(r => `<tr><th><a href="https://www.dhlottery.co.kr/lt645/result?ltEpsd=${r.round}">${r.round}</a><small><time datetime="${r.date}">${r.date}</time></small></th><td>${r.numbers.join(" · ")}</td><td>${r.bonus}</td></tr>`).join("\n")}
      </tbody></table></section>` : "";
    const lookup = `<form class="lookup" id="lookup"><label for="lookup-round">${l.lookup}</label>
      <input id="lookup-round" type="number" inputmode="numeric" min="1" step="1" required><button>${l.search}</button></form>`;
    const schema = {"@context":"https://schema.org","@type":"WebPage",name:c.heading,description:c.description,url,inLanguage:lang,
      isPartOf:{"@type":"WebSite","@id":origin+"/#website",url:origin+"/",name:"로또픽",alternateName:"LottoPick"}};
    if (isGenerator) {
      schema.mainEntity = {"@type":"WebApplication", name:c.heading, url, inLanguage:lang, applicationCategory:"UtilitiesApplication", operatingSystem:"Web", isAccessibleForFree:true, description:c.description};
    } else {
      schema.citation = Lotto.snapshots.map(r => "https://www.dhlottery.co.kr/lt645/result?ltEpsd=" + r.round);
    }
    const html = `<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)}</title><meta name="description" content="${esc(c.description)}">
<link rel="canonical" href="${url}">
${languages.map(k=>`<link rel="alternate" hreflang="${k}" href="${origin + pathFor(k,page)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${origin + pathFor("en",page)}">
<meta name="naver-site-verification" content="b88d51c26ca1523037550cfbd25bbb2ce44bfdd6">
<meta name="msvalidate.01" content="1B679955FB88C4882191A16103CA7FAA">
${verify ? `<meta name="google-site-verification" content="${esc(verify)}">` : ""}
<meta property="og:type" content="website"><meta property="og:site_name" content="${l.brand}">
<meta property="og:title" content="${esc(c.title)}"><meta property="og:description" content="${esc(c.description)}">
<meta property="og:locale" content="${lang === "ko" ? "ko_KR" : "en_US"}"><meta property="og:url" content="${url}">
<link rel="alternate" type="application/rss+xml" title="로또픽 소식" href="/rss.xml">
<link rel="icon" href="/assets/clover.svg" type="image/svg+xml"><link rel="stylesheet" href="${assetUrl("style.css")}">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
${scripts.map(s=>`<script src="${assetUrl(s + ".js")}" defer></script>`).join("\n")}
</head><body>${symbols}
<a class="skip" href="#main">${l.skip}</a>
<header class="site-header"><div class="wrap header-inner"><a class="brand" href="${pathFor(lang,pages.generator)}"><span class="brand-mark"><svg class="icon" aria-hidden="true"><use href="#i-clover"/></svg></span>${l.brand}</a>
<a class="language" lang="${other}" hreflang="${other}" href="${pathFor(other,page)}">${other === "en" ? "English" : "한국어"}</a></div></header>
<main class="wrap" id="main">
${isGenerator ? "" : `<header class="page-intro"><h1>${c.heading}</h1>${lookup}</header>`}
${render(hero,l)}
${isGenerator ? render(picker,{...l,genTitle:c.heading}) : archive}
<nav class="tool-links" aria-label="${lang === "ko" ? "로또 도구" : "Lotto tools"}">${nav}</nav>
<section class="card guide"><h2>${c.guide}</h2><p>${c.usage}</p>
<h3>${l.faq}</h3>${c.faq.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join("\n")}</section>
<noscript>${l.fallback}</noscript></main><div class="notice" role="status" id="notice"></div></body></html>\n`;
    const dir = join(root,"dist",path);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,"index.html"),html);
    urls.push(url);
  }
}
writeFileSync(join(root,"dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url=>`  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>\n`);
