"use strict";

(() => {
  const el = id => document.getElementById(id);
  const copy = Lotto.copy();
  const countLabel = count => Lotto.text(count === 1 ? copy.quantityOne : copy.quantityMany, {count});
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
    el("history-total").textContent = records.length ? countLabel(records.length) : copy.zero;
    el("reset").disabled = records.length === 0;
    el("history-empty").hidden = records.length > 0;
    el("saved-rows").innerHTML = records.slice(0,visible).map((row,i) =>
      '<li class="saved-row"><span class="row-no">' + String(i+1).padStart(2,"0") +
      '</span><div class="row-balls">' + row.numbers.map(ball).join("") +
      '</div></li>').join("");
    el("more").hidden = visible >= records.length;
    el("more").textContent = copy.more + " (" + Math.min(visible,records.length) + "/" + records.length + ") ";
    el("more").insertAdjacentHTML("beforeend", icon("down"));
  }
  const quantity = el("quantity");
  function syncQuantity() {
    Lotto.validateNumber(quantity, copy.quantityError);
    const value = quantity.valueAsNumber;
    const valid = quantity.validity.valid;
    el("less").disabled = valid && value <= 1;
    el("plus").disabled = valid && value >= 20;
    el("draw-cta").textContent = valid ? (value === 1 ? copy.generate : Lotto.text(copy.generateMany, {count:value, quantity:countLabel(value)})) : copy.generateInvalid;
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
    announce(Lotto.text(copy.generated, {count:newRows.length, quantity:countLabel(newRows.length)}));
  });
  el("more").addEventListener("click", () => { visible += 10; renderRows(); });
  el("reset").addEventListener("click", () => {
    records = [];
    visible = 5;
    renderRows();
    refreshExports();
    announce(copy.cleared);
    el("generate").focus({preventScroll:true});
  });
  const kakao = /KAKAOTALK/i.test(navigator.userAgent);
  if (kakao) {
    el("xlsx").hidden = true;
    el("png").hidden = true;
    el("kakao-save-notice").textContent = copy.kakaoSave;
    el("kakao-save-notice").hidden = false;
  }
  const formats = kakao ? [] : ["xlsx", "png"];
  const downloadLinks = new Map();

  async function prepareFile(format, snapshot) {
    const link = downloadLinks.get(format);
    try {
      await import("/export.js?v=4");
      if (format === "xlsx") await import("/assets/fflate.min.js?v=1");
      if (records !== snapshot) return;
      const at = Date.now();
      const blob = format === "png" ? await TicketExport.png(snapshot) : TicketExport.workbook(snapshot, at);
      if (records !== snapshot) return;
      const url = URL.createObjectURL(blob);
      const stamp = Lotto.stamp(at).replace(/\D/g, "");
      const name = Lotto.text(copy.fileName, {count:snapshot.length, date:stamp}) + "." + format;
      link.setAttribute("aria-disabled", "false");
      link.tabIndex = 0;
      link.download = name;
      link.href = url;
    } catch {
      if (records !== snapshot) return;
      link.dataset.retry = "true";
      link.setAttribute("aria-disabled", "false");
      link.tabIndex = 0;
      announce(copy.saveError);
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
