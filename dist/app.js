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
  function refreshExports() {
    for (const format of formats) {
      const link = el(format);
      if (link.hasAttribute("href")) URL.revokeObjectURL(link.href);
      link.removeAttribute("href");
      link.removeAttribute("download");
      link.removeAttribute("aria-busy");
      link.setAttribute("aria-disabled", String(!records.length));
      link.tabIndex = records.length ? 0 : -1;
    }
  }

  async function download(format) {
    const link = el(format);
    if (!records.length || link.hasAttribute("aria-busy")) return;

    const snapshot = records;
    link.setAttribute("aria-busy", "true");
    try {
      const modules = [import("/export.js?v=4")];
      if (format === "xlsx") modules.push(import("/assets/fflate.min.js?v=1"));
      await Promise.all(modules);
      if (records !== snapshot) return;
      const at = Date.now();
      const blob = format === "png" ? await TicketExport.png(snapshot) : TicketExport.workbook(snapshot, at);
      if (records !== snapshot) return;

      const stamp = Lotto.stamp(at).replace(/\D/g, "");
      link.download = Lotto.text(copy.fileName, {count:snapshot.length, date:stamp}) + "." + format;
      link.href = URL.createObjectURL(blob);
      link.click();
    } catch {
      if (records === snapshot) announce(copy.saveError);
    } finally {
      if (records === snapshot) link.removeAttribute("aria-busy");
    }
  }

  for (const format of formats) {
    const link = el(format);
    // After the first save, the browser can reuse the prepared file directly.
    link.addEventListener("click", event => {
      if (link.hasAttribute("href")) return;
      event.preventDefault();
      download(format);
    });
    link.addEventListener("keydown", event => {
      if (event.key === "Enter" && !link.hasAttribute("href")) {
        event.preventDefault();
        download(format);
      }
    });
  }
  refreshExports();
  renderRows();
})();
