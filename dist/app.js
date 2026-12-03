"use strict";

(() => {
  const el = id => document.getElementById(id);
  const resultPrefix = "lottopick.draw.v1.";
  const cache = new Map();
  const requests = new Set();
  const minute = 60000;
  const sixHours = 360 * minute;
  const limit = 20;
  let visible = 5, records = [];
  let currentWeek = 0, lastDue = 0, noticeTimer;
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
    el("history-total").textContent = records.length + "개";
    el("reset").disabled = el("xlsx").disabled = el("png").disabled = records.length === 0;
    el("history-empty").hidden = records.length > 0;
    el("saved-rows").innerHTML = records.slice(0,visible).map((row,i) =>
      '<li class="saved-row"><span class="row-no">' + String(i+1).padStart(2,"0") +
      '</span><div class="row-balls">' + row.numbers.map(ball).join("") +
      '</div></li>').join("");
    el("more").hidden = visible >= records.length;
    el("more").innerHTML = "더보기 (" + Math.min(visible,records.length) + "/" + records.length + ") " + icon("down");
  }
  const quantity = el("quantity");
  function syncQuantity() {
    const value = quantity.valueAsNumber;
    const valid = quantity.validity.valid;
    el("less").disabled = valid && value <= 1;
    el("plus").disabled = valid && value >= 20;
    el("draw-cta").textContent = valid ? "번호 " + value + "개 뽑기" : "번호 뽑기";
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
    announce("새 번호 " + newRows.length + "개를 뽑았어요.");
  });
  el("more").addEventListener("click", () => { visible += 10; renderRows(); });
  el("reset").addEventListener("click", () => {
    records = [];
    visible = 5;
    renderRows();
    announce("뽑은 번호를 모두 비웠어요.");
    el("generate").focus({preventScroll:true});
  });
  async function save(format) {
    const saved = records.slice();
    if (!saved.length) return;
    try {
      const blob = format === "png" ? await TicketExport.png(saved) : TicketExport.workbook(saved);
      TicketExport.download(blob,saved,format); announce(saved.length + "개를 파일에 담았어요.");
    } catch { announce("파일을 만들지 못했어요. 다시 저장해 주세요."); }
  }
  el("xlsx").addEventListener("click", () => save("xlsx"));
  el("png").addEventListener("click", () => save("png"));
  function cachedDraw(round) {
    const fallback = cache.get(round) || {
      result: Lotto.snapshots.find(draw => draw.round === round),
      checkedAt: 0, pending: false
    };
    try {
      const stored = JSON.parse(localStorage.getItem(resultPrefix + round));
      if (!stored) return fallback;
      // Older entries contained the result directly, without a check time.
      const result = Lotto.validResult(stored.result, round) ? stored.result :
        Lotto.validResult(stored, round) ? stored : fallback.result;
      const checkedAt = Number.isSafeInteger(stored.checkedAt) && stored.checkedAt <= Date.now() ? stored.checkedAt : 0;
      if (checkedAt < fallback.checkedAt || (!result && stored.round !== round)) return fallback;
      return {result, checkedAt, pending: stored.pending === true};
    } catch { return fallback; }
  }

  function renderResult() {
    const round = Number(el("round-select").value);
    const future = round > Lotto.calendar().latestDue;
    const entry = cachedDraw(round);
    const result = future ? null : entry.result;
    el("draw-date").textContent = Lotto.dateOf(round).replaceAll("-",". ") + ". (토) " + (future ? "추첨 예정" : "추첨");
    el("official").href = "https://www.dhlottery.co.kr/lt645/result?ltEpsd=" + (future ? Lotto.calendar().latestDue : round);
    const prize = el("prize");
    prize.hidden = !result;
    if (result) {
      el("prize-value").textContent = "1등 한 줄당 " + result.prize.toLocaleString("ko-KR") + "원 · 총 " + result.winners.toLocaleString("ko-KR") + "줄";
      el("draw-detail").innerHTML = '<div class="win-balls">' + result.numbers.map(ball).join("") +
        '<span class="plus">+</span>' + ball(result.bonus) + '<span class="bonus-caption">보너스</span></div>';
    } else {
      const text = future ? "토요일 오후 8시 35분경 추첨해요." : requests.has(round) ? "당첨번호를 확인하고 있어요." :
        entry.pending ? "결과 발표를 기다리고 있어요. 1분마다 확인해요." :
        '결과를 불러오지 못했어요. <button class="retry" type="button">다시 조회</button>';
      el("draw-detail").innerHTML = '<div class="pending">' + text + '</div>';
    }
  }
  async function updateResult(round, {manual = false, tick = false} = {}) {
    if (document.hidden || round > Lotto.calendar().latestDue || requests.has(round)) return;
    const previous = cachedDraw(round);
    const now = Date.now();
    const elapsed = now - previous.checkedAt;
    if (previous.result && elapsed >= 0 && elapsed < sixHours) return;
    if (!previous.result && !manual && elapsed >= 0 && elapsed < minute) return;
    if (tick && !previous.result && previous.checkedAt && !previous.pending) return;

    requests.add(round);
    renderResult();
    const entry = {...previous, round, checkedAt: now};
    try {
      const result = await Lotto.fetchResult(round);
      if (result) entry.result = result;
      entry.pending = !entry.result && !result;
    } catch {
      // A connection failure alone does not establish that the draw is unpublished.
    } finally {
      const latest = cachedDraw(round);
      // An older response from a second tab must not replace a published result.
      if (latest.checkedAt <= entry.checkedAt || (!latest.result && entry.result)) {
        entry.result = entry.result || latest.result;
        if (entry.result) entry.pending = false;
        cache.set(round, entry);
        try { localStorage.setItem(resultPrefix + round, JSON.stringify(entry)); } catch {}
      }
      requests.delete(round);
      if (Number(el("round-select").value) === round) renderResult();
    }
  }

  function refreshCalendar(tick = false) {
    const cal = Lotto.calendar();
    if (currentWeek !== cal.current || lastDue !== cal.latestDue) {
      currentWeek = cal.current; lastDue = cal.latestDue;
      const groups = ["이번 주", "지난주", "지지난주"].map((label, i) => {
        const group = document.createElement("optgroup"); group.label = label;
        group.append(new Option("제" + (cal.current - i) + "회 · " + label, cal.current - i));
        return group;
      });
      el("round-select").replaceChildren(...groups);
      el("round-select").value = String(cal.latestDue);
    }
    renderResult(); updateResult(Number(el("round-select").value), {tick});
  }
  el("round-select").addEventListener("change", () => { renderResult(); updateResult(Number(el("round-select").value)); });
  el("draw-detail").addEventListener("click", event => {
    if (event.target.closest(".retry")) updateResult(Number(el("round-select").value), {manual:true});
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshCalendar(); });
  setInterval(() => { if (!document.hidden) refreshCalendar(true); }, minute);
  renderRows(); refreshCalendar();
})();
