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
    el("reset").disabled = el("xlsx").disabled = el("png").disabled = records.length === 0;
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
    announce(en ? "Generated " + countLabel(newRows.length) : "새 번호 " + newRows.length + "개를 뽑았어요.");
  });
  el("more").addEventListener("click", () => { visible += 10; renderRows(); });
  el("reset").addEventListener("click", () => {
    records = [];
    visible = 5;
    renderRows();
    announce(en ? "Picks cleared." : "뽑은 번호를 모두 비웠어요.");
    el("generate").focus({preventScroll:true});
  });
  async function save(format) {
    const saved = records.slice();
    if (!saved.length) return;
    try {
      await import("/export.js");
      if (format === "xlsx") await import("/assets/fflate.min.js");
      const blob = format === "png" ? await TicketExport.png(saved) : TicketExport.workbook(saved);
      TicketExport.download(blob,saved,format); announce(en ? "Saved " + countLabel(saved.length) : saved.length + "개를 파일에 담았어요.");
    } catch { announce(en ? "Could not save the file. Please try again." : "파일을 만들지 못했어요. 다시 저장해 주세요."); }
  }
  el("xlsx").addEventListener("click", () => save("xlsx"));
  el("png").addEventListener("click", () => save("png"));
  renderRows();
})();
