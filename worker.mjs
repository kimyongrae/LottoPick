const SOURCE = "https://cdn.jsdelivr.net/gh/kimyongrae/LottoPick@edaac53";
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    const allowed = ["/index.html", "/style.css", "/app.js", "/lotto.js", "/export.js",
      "/assets/clover.svg", "/assets/fflate.min.js", "/assets/PretendardVariable.woff2",
      "/assets/Pretendard-LICENSE.txt", "/assets/fflate-LICENSE.txt"];
    if (!allowed.includes(path)) return new Response("Not Found", { status: 404 });
    return fetch(SOURCE + "/dist" + path, { method: request.method });
  }
};
