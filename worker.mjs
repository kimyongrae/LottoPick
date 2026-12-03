const SOURCE = "https://cdn.jsdelivr.net/gh/kimyongrae/LottoPick@699d16ea889bdacc4903f35222f16517caa07e98";
const types = new Map([
  ["/index.html", "text/html; charset=utf-8"],
  ["/robots.txt", "text/plain; charset=utf-8"],
  ["/sitemap.xml", "application/xml; charset=utf-8"],
  ["/rss.xml", "application/rss+xml; charset=utf-8"]
]);
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    if (url.pathname === "/rss") return Response.redirect(new URL("/rss.xml", url), 301);
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    const allowed = ["/style.css", "/app.js", "/lotto.js", "/export.js",
      "/assets/clover.svg", "/assets/fflate.min.js", "/assets/PretendardVariable.woff2",
      "/assets/Pretendard-LICENSE.txt", "/assets/fflate-LICENSE.txt"];
    if (!types.has(path) && !allowed.includes(path)) return new Response("Not Found", { status: 404 });
    const response = await fetch(SOURCE + "/dist" + path, { method: request.method });
    const headers = new Headers(response.headers);
    if (response.ok && types.has(path)) {
      headers.set("Content-Type", types.get(path));
      headers.set("Cache-Control", "public, max-age=300");
    }
    return new Response(response.body, { status: response.status, headers });
  }
};
