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
  const formats = ["xlsx", "png"];
  const files = new Map();
  const downloadLinks = new Map();
  let help = el("save-help");
  if (!help) {
    // Pages already open with the earlier HTML can load the updated script.
    help = document.createElement("section");
    help.className = "save-help";
    help.hidden = true;
    document.querySelector(".records-head").after(help);
  }
  let activeFormat;

  function showHelp(format) {
    activeFormat = format;
    const entry = files.get(format);
    const isImage = format === "png";
    const p = document.createElement("p");
    help.replaceChildren(p);
    help.hidden = false;
    if (!entry) {
      p.textContent = en ? "Preparing your file…" : "파일을 준비하고 있어요.";
      return;
    }
    p.textContent = en ? "If the download didn’t start, use one of the options below." :
      "다운로드가 시작되지 않으면 아래 방법으로 저장하세요.";
    if (entry.url) {
      const link = document.createElement("a");
      link.href = entry.url;
      link.download = entry.name;
      link.textContent = en ? "Download file" : "파일 내려받기";
      help.append(link);
      if (typeof window.showSaveFilePicker === "function") {
        const saveAs = document.createElement("button");
        saveAs.type = "button";
        saveAs.textContent = en ? "Save as…" : "다른 이름으로 저장…";
        saveAs.onclick = async () => {
          try {
            const handle = await window.showSaveFilePicker({
              suggestedName: entry.name,
              types: [{description: format.toUpperCase(), accept: {[entry.blob.type]: ["." + format]}}]
            });
            const stream = await handle.createWritable();
            await stream.write(entry.blob);
            await stream.close();
            announce(en ? "File saved." : "파일을 저장했어요.");
          } catch (error) {
            if (error.name !== "AbortError") announce(en ? "Use the download link or the option below." : "파일 내려받기 또는 아래 방법을 이용해 주세요.");
          }
        };
        help.append(saveAs);
      }
      if (navigator.share && navigator.canShare && typeof File === "function") {
        const data = {files: [new File([entry.blob], entry.name, {type: entry.blob.type})]};
        if (navigator.canShare(data)) {
          const share = document.createElement("button");
          share.type = "button";
          share.textContent = en ? "Share file…" : "파일 공유…";
          share.onclick = () => navigator.share(data).catch(error => {
            if (error.name !== "AbortError") announce(en ? "Use the download link or the option below." : "파일 내려받기 또는 아래 방법을 이용해 주세요.");
          });
          help.append(share);
        }
      }
    } else {
      p.textContent = en ? "File preparation failed." : "파일을 준비하지 못했어요.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = en ? "Try again" : "다시 준비";
      retry.onclick = () => { refreshExports(); showHelp(format); };
      help.append(retry);
    }
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    details.append(summary);
    if (isImage && entry.url) {
      summary.textContent = en ? "View image to save it directly" : "이미지 보기 · 길게 누르거나 우클릭해서 저장";
      const image = document.createElement("img");
      image.alt = en ? "My lotto picks" : "내 로또 번호표";
      image.src = entry.url;
      details.append(image);
    } else {
      summary.textContent = en ? "Select numbers to copy into Excel" : "엑셀에 붙여넣을 번호 선택";
      const table = document.createElement("textarea");
      table.readOnly = true;
      table.rows = Math.min(records.length, 6);
      table.setAttribute("aria-label", summary.textContent);
      table.value = records.map(r => r.numbers.join("\t")).join("\n");
      table.onfocus = () => table.select();
      details.append(table);
    }
    help.append(details);
  }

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
      files.set(format, {url, name, blob});
      link.download = name;
      link.href = url;
    } catch {
      if (records !== snapshot) return;
      files.set(format, {});
    }
    if (activeFormat === format) showHelp(format);
  }

  function refreshExports() {
    activeFormat = null;
    help.hidden = true;
    help.replaceChildren();
    for (const entry of files.values()) {
      if (entry.url) URL.revokeObjectURL(entry.url);
    }
    files.clear();
    for (const format of formats) {
      const link = downloadLinks.get(format);
      link.removeAttribute("href");
      link.setAttribute("aria-disabled", String(!records.length));
      link.tabIndex = records.length ? 0 : -1;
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
    link.addEventListener("click", () => { if (records.length) showHelp(format); });
    link.addEventListener("keydown", event => {
      if (event.key === "Enter" && !link.hasAttribute("href") && records.length) showHelp(format);
    });
  }
  refreshExports();
  renderRows();
})();
