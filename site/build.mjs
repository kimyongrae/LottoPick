import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createHash } from "node:crypto";
import Lotto from "../dist/lotto.js";

const root = fileURLToPath(new URL("../", import.meta.url));
function assetUrl(name) {
  const hash = createHash("sha256").update(readFileSync(join(root, "dist", name))).digest("hex");
  return "/" + name + "?v=" + hash.slice(0, 12);
}
const origin = "https://lottopick.dayrvia.com";
const analyticsId = "G-8BHK60VWEB";
const publisherId = "pub-1260998752478544";
export const adSenseScript = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${publisherId}" crossorigin="anonymous"></script>`;
const languages = ["ko", "en"];
const pathFor = (lang, page) => (lang === "ko" ? "/" : "/en/") + page.slug;
const esc = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const template = name => readFileSync(join(root, "site", name + ".html"), "utf8");
const scriptJson = value => JSON.stringify(value).replaceAll("<", "\\u003c");
// URL fragments never reach the server. Only redirect known page names.
function legacyPageLinks(lang, pages) {
  const routes = {
    generator: pathFor(lang, pages.generator),
    results: pathFor(lang, pages.results),
    check: pathFor(lang, pages.results),
    en: pathFor("en", pages.generator),
    "en/results": pathFor("en", pages.results),
    "en/check": pathFor("en", pages.results)
  };
  return `<script>
  function redirectPageFragment() {
    const routes = ${scriptJson(routes)};
    const key = location.hash.slice(1).replace(/^\\/|\\/$/g, "");
    if (!Object.hasOwn(routes, key)) return;
    const url = routes[key] + location.search;
    if (routes[key] === location.pathname) history.replaceState(history.state, "", url);
    else location.replace(url);
  }
  window.addEventListener("hashchange", redirectPageFragment);
  redirectPageFragment();
</script>`;
}

const googleAnalytics = `<script>
  if (location.origin === ${scriptJson(origin)}) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ${scriptJson(analyticsId)});

    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + ${scriptJson(analyticsId)};
    document.head.append(tag);
  }
</script>`;
const symbols = template("symbols"), picker = template("picker"), hero = template("hero");
const resultKeys = [
  "drawNumber", "dateDrawn", "dateScheduled", "prizeAmount", "prizeAmountOne",
  "scheduled", "loading", "pending", "resultError", "retry", "thisWeek", "lastWeek",
  "twoWeeksAgo", "lookupError"
];

function clientCopy(labels, messages, isGenerator) {
  const {bonus, brand, generate, more, zero} = labels;
  if (isGenerator) return {bonus, brand, generate, more, zero, ...messages};
  const copy = {bonus};
  for (const key of resultKeys) copy[key] = messages[key];
  return copy;
}

function usedSymbols(html) {
  return symbols.replace(/^[ \t]*<symbol id="([^"]+)"[^>]*>[\s\S]*?<\/symbol>\n?/gm,
    (symbol, id) => html.includes(`href="#${id}"`) ? symbol : "");
}

const render = (html, copy) => html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!(key in copy)) throw new Error("Missing translation: " + key);
  return esc(copy[key]);
});
export function buildSite({labels, pages, messages, rss}) {
  const files = new Map();
  const urls = [];
  for (const lang of languages) {
    const other = lang === "ko" ? "en" : "ko";
    for (const [feature, page] of Object.entries(pages)) {
      const c = page[lang], l = labels[lang], path = pathFor(lang, page), url = origin + path;
      const isGenerator = feature === "generator";
      const scripts = ["lotto", ...(isGenerator ? ["app"] : []), "results"];
      const nav = Object.values(pages).map(p => `<a href="${pathFor(lang,p)}"${p === page ? ' aria-current="page"' : ''}>${esc(p[lang].nav)}</a>`).join("\n");
      const verify = process.env.GOOGLE_SITE_VERIFICATION;
      const archive = feature === "results" ? `<section class="card archive"><h2>${esc(l.archived)}</h2>
      <table><caption>${esc(l.archiveCaption)}</caption><thead><tr><th scope="col">${esc(l.draw)}</th><th scope="col">${esc(l.main)}</th><th scope="col">${esc(l.bonus)}</th></tr></thead><tbody>
      ${Lotto.snapshots.map(r => `<tr><th scope="row"><a href="https://www.dhlottery.co.kr/lt645/result?ltEpsd=${r.round}">${esc(Lotto.text(messages[lang].drawNumber,{round:r.round}))}</a><time datetime="${r.date}">${Lotto.drawDate(r.date,lang)}</time></th><td><div class="archive-numbers">${r.numbers.map(n => `<span>${n}</span>`).join(" ")}</div></td><td>${r.bonus}</td></tr>`).join("\n")}
      </tbody></table></section>` : "";
      const lookup = `<form class="lookup" id="lookup"><label for="lookup-round">${esc(l.lookup)}</label>
      <input id="lookup-round" type="number" inputmode="numeric" min="1" step="1" required><button>${esc(l.search)}</button></form>`;
      const schema = {"@context":"https://schema.org","@type":"WebPage",name:c.heading,description:c.description,url,inLanguage:lang,
        isPartOf:{"@type":"WebSite","@id":origin+"/#website",url:origin+"/",name:labels.ko.brand,alternateName:labels.en.brand}};
      if (isGenerator) {
        schema.mainEntity = {"@type":"WebApplication", name:c.heading, url, inLanguage:lang, applicationCategory:"UtilitiesApplication", operatingSystem:"Web", isAccessibleForFree:true, description:c.description};
      } else {
        schema.citation = Lotto.snapshots.map(r => "https://www.dhlottery.co.kr/lt645/result?ltEpsd=" + r.round);
      }
      const html = `<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${legacyPageLinks(lang, pages)}
${googleAnalytics}
${adSenseScript}
<title>${esc(c.title)}</title><meta name="description" content="${esc(c.description)}">
<link rel="canonical" href="${url}">
${languages.map(k=>`<link rel="alternate" hreflang="${k}" href="${origin + pathFor(k,page)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${origin + pathFor("en",page)}">
<meta name="naver-site-verification" content="b88d51c26ca1523037550cfbd25bbb2ce44bfdd6">
<meta name="msvalidate.01" content="1B679955FB88C4882191A16103CA7FAA">
${verify ? `<meta name="google-site-verification" content="${esc(verify)}">` : ""}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(l.brand)}">
<meta property="og:title" content="${esc(c.title)}"><meta property="og:description" content="${esc(c.description)}">
<meta property="og:locale" content="${lang === "ko" ? "ko_KR" : "en_US"}"><meta property="og:url" content="${url}">
<link rel="alternate" type="application/rss+xml" title="${esc(rss.title)}" href="/rss.xml">
<link rel="icon" href="/assets/clover.svg" type="image/svg+xml"><link rel="stylesheet" href="${assetUrl("style.css")}">
<script type="application/ld+json">${scriptJson(schema)}</script>
<script id="site-copy" type="application/json">${scriptJson(clientCopy(l, messages[lang], isGenerator))}</script>
${scripts.map(s=>`<script src="${assetUrl(s + ".js")}" defer></script>`).join("\n")}
</head><body>
<button type="button" class="skip" hidden>${esc(l.skip)}</button>
<noscript><a class="skip" href="#main">${esc(l.skip)}</a></noscript>
<header class="site-header"><div class="wrap header-inner"><a class="brand" href="${pathFor(lang,pages.generator)}"><span class="brand-mark"><svg class="icon" aria-hidden="true"><use href="#i-clover"/></svg></span>${esc(l.brand)}</a>
<nav class="tool-links" aria-label="${esc(l.toolsNav)}">${nav}</nav>
<a class="language" lang="${other}" hreflang="${other}" href="${pathFor(other,page)}">${other === "en" ? "English" : "한국어"}</a></div></header>
<main class="wrap" id="main" tabindex="-1">
${isGenerator ? "" : `<header class="page-intro"><h1>${esc(c.heading)}</h1>${lookup}</header>`}
${render(hero,l)}
${isGenerator ? render(picker,{...l,genTitle:c.heading}) : archive}
<section class="guide"><h2>${esc(c.guide)}</h2><p>${esc(c.usage)}</p>
<h3>${esc(l.faq)}</h3>${c.faq.map(([q,a])=>`<details><summary>${esc(q)}<svg class="icon" aria-hidden="true"><use href="#i-down"/></svg></summary><p>${esc(a)}</p></details>`).join("\n")}</section>
<noscript>${esc(l.fallback)}</noscript></main><div class="notice" role="status" id="notice"></div></body></html>\n`;
      files.set(path + "index.html", html.replace("<body>", () => "<body>" + usedSymbols(html)));
      urls.push(url);
    }
  }
  files.set("/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url=>`  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>\n`);
  files.set("/rss.xml", render(template("rss.xml"), rss));
  files.set("/ads.txt", `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`);
  return files;
}

export function writeSite(files) {
  for (const [path, content] of files) {
    const destination = join(root, "dist", path);
    mkdirSync(join(destination, ".."), {recursive:true});
    writeFileSync(destination, content);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeSite(buildSite(JSON.parse(readFileSync(join(root, "site/content.json"), "utf8"))));
}
