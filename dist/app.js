"use strict";

(() => {
  const el = id => document.getElementById(id);
  const en = document.documentElement.lang === "en";
  const countLabel = n => en ? n + (n === 1 ? " line" : " lines") : n + "개";
  const limit = 20;
  let visible = 5, records = [];
  let noticeTimer;
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const ball = n => '<span class="ball ' + Lotto.color(n) + '">' + n + '</span>';

  function announce(message) {
    clearTimeout(noticeTimer);
    el("notice").textContent = message;
    el("notice").classList.add("show");
    noticeTimer = setTimeout(() => el("notice").classList.remove("show"), 2800);
  }

  // Discard generated numbers saved by earlier versions on the first new page load.
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("lottopick.batch.v1.")) localStorage.removeItem(key);
    }
  } catch { /* Generated numbers are kept in page memory. */ }

  function renderRows() {
    el("history-total").textContent = countLabel(records.length);
    el("reset").disabled = records.length === 0;
    el("history-empty").hidden = records.length > 0;
    el("saved-rows").innerHTML = records.slice(0,visible).map((row,i) =>
      '<li class="saved-row"><span class="row-no">' + String(i+1).padStart(2,"0") +
      '</span><div class="row-balls">' + row.numbers.map(ball).join("") +
      '</div></li>').join("");
    el("more").hidden = visible >= records.length;
    el("more").innerHTML = (en ? "Show more (" : "더보기 (") + Math.min(visible,records.length) + "/" + records.length + ") " + icon("down");
  }
  const quantity = el("quantity");
  function syncQuantity() {
    const value = quantity.valueAsNumber;
    const valid = quantity.validity.valid;
    el("less").disabled = valid && value <= 1;
    el("plus").disabled = valid && value >= 20;
    el("draw-cta").textContent = valid ? (en ? "Generate " + countLabel(value) : "번호 " + value + "개 뽑기") : (en ? "Generate" : "번호 뽑기");
  }
  function stepQuantity(delta) {
    const value = quantity.valueAsNumber;
    quantity.value = Math.min(20, Math.max(1, Number.isFinite(value) ? Math.round(value) + delta : 1));
    syncQuantity();
  }
  quantity.value = 1;
  syncQuantity();
  quantity.addEventListener("input", syncQuantity);
  el("less").addEventListener("click", () => stepQuantity(-1));
  el("plus").addEventListener("click", () => stepQuantity(1));
  el("pick-form").addEventListener("submit", event => {
    event.preventDefault();
    const batch = Lotto.createBatch(quantity.valueAsNumber);
    const newRows = batch.games.map(numbers => ({numbers}));
    records = newRows.concat(records).slice(0, limit);
    visible = Math.max(5, newRows.length);
    renderRows();
    refreshExports();
    announce(en ? "Generated " + countLabel(newRows.length) : "새 번호 " + newRows.length + "개를 뽑았어요.");
  });
  el("more").addEventListener("click", () => { visible += 10; renderRows(); });
  el("reset").addEventListener("click", () => {
    records = [];
    visible = 5;
    renderRows();
    refreshExports();
    announce(en ? "Picks cleared." : "뽑은 번호를 모두 비웠어요.");
    el("generate").focus({preventScroll:true});
  });
  const kakao = /KAKAOTALK/i.test(navigator.userAgent);
  if (kakao) {
    el("xlsx").hidden = true;
    el("png").hidden = true;
    el("kakao-save-notice").textContent = en ? "Excel and PNG downloads are unavailable in KakaoTalk. Open this page in a browser to save." : "카카오톡에서는 엑셀과 PNG 저장을 사용할 수 없어요. 브라우저로 열어 저장해 주세요.";
    el("kakao-save-notice").hidden = false;
  }
  const formats = kakao ? [] : ["xlsx", "png"];
  const downloadLinks = new Map();

  async function prepareFile(format, snapshot) {
    const link = downloadLinks.get(format);
    try {
      await import("/export.js?v=2");
      if (format === "xlsx") await import("/assets/fflate.min.js?v=1");
      if (records !== snapshot) return;
      const blob = format === "png" ? await TicketExport.png(snapshot) : TicketExport.workbook(snapshot);
      if (records !== snapshot) return;
      const url = URL.createObjectURL(blob);
      const stamp = Lotto.stamp(Date.now()).replace(/\D/g, "");
      const name = (en ? "LottoPick_" + snapshot.length : "로또픽_번호표_" + snapshot.length + "개") + "_" + stamp + "." + format;
      link.setAttribute("aria-disabled", "false");
      link.tabIndex = 0;
      link.download = name;
      link.href = url;
    } catch {
      if (records !== snapshot) return;
      link.dataset.retry = "true";
      link.setAttribute("aria-disabled", "false");
      link.tabIndex = 0;
      announce(en ? "Could not prepare the file. Select Save to retry." : "파일을 준비하지 못했어요. 저장을 다시 눌러 주세요.");
    }
  }

  function refreshExports() {
    for (const format of formats) {
      const link = downloadLinks.get(format);
      if (link.hasAttribute("href")) URL.revokeObjectURL(link.href);
      delete link.dataset.retry;
      link.removeAttribute("href");
      link.setAttribute("aria-disabled", "true");
      link.tabIndex = -1;
      if (records.length) prepareFile(format, records);
    }
  }

  for (const format of formats) {
    let link = el(format);
    if (link.tagName === "BUTTON") {
      const anchor = document.createElement("a");
      anchor.id = format;
      anchor.append(...link.childNodes);
      link.replaceWith(anchor);
      link = anchor;
    }
    downloadLinks.set(format, link);
    function retry() {
      if (!link.dataset.retry || !records.length) return;
      delete link.dataset.retry;
      prepareFile(format, records);
    }
    link.addEventListener("click", retry);
    link.addEventListener("keydown", event => { if (event.key === "Enter") retry(); });
  }
  refreshExports();
  renderRows();
})();
