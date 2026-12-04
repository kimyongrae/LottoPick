"use strict";

(() => {
  const el = id => document.getElementById(id);
  const en = document.documentElement.lang === "en";
  const drawLabel = n => en ? "Draw " + n : "제" + n + "회";
  const resultPrefix = "lottopick.draw.v1.";
  const cache = new Map();
  const requests = new Set();
  const minute = 60000;
  const sixHours = 360 * minute;
  let currentWeek = 0, lastDue = 0;
  const ball = n => '<span class="ball ' + Lotto.color(n) + '">' + n + '</span>';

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
    document.dispatchEvent(new CustomEvent("draw-update", {detail: {round, result}}));
    el("draw-date").textContent = en ? Lotto.dateOf(round) + (future ? " · Scheduled (KST)" : " · Draw date (KST)") : Lotto.dateOf(round).replaceAll("-",". ") + ". (토) " + (future ? "추첨 예정" : "추첨");
    el("official").href = "https://www.dhlottery.co.kr/lt645/result?ltEpsd=" + (future ? Lotto.calendar().latestDue : round);
    if (el("lookup-round") && document.activeElement !== el("lookup-round")) el("lookup-round").value = round;
    const prize = el("prize");
    prize.hidden = !result;
    if (result) {
      el("prize-value").textContent = en ? "₩" + result.prize.toLocaleString("en-US") + " per line · " + result.winners + " winning lines" : "1등 한 줄당 " + result.prize.toLocaleString("ko-KR") + "원 · 총 " + result.winners.toLocaleString("ko-KR") + "줄";
      el("draw-detail").innerHTML = '<div class="win-balls">' + result.numbers.map(ball).join("") +
        '<span class="plus">+</span>' + ball(result.bonus) + '<span class="bonus-caption">' + (en ? "Bonus" : "보너스") + '</span></div>';
    } else {
      const text = future ? (en ? "Saturday draw, around 8:35 pm KST." : "토요일 오후 8시 35분경 추첨해요.") : requests.has(round) ? (en ? "Looking up this draw…" : "당첨번호를 확인하고 있어요.") :
        entry.pending ? (en ? "Results pending. Checking every minute." : "결과 발표를 기다리고 있어요. 1분마다 확인해요.") :
        en ? 'Result unavailable. <button class="retry" type="button">Try again</button>' : '결과를 불러오지 못했어요. <button class="retry" type="button">다시 조회</button>';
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
      if (el("lookup-round")) el("lookup-round").max = cal.current;
      const weeks = en ? ["This week", "Last week", "Two weeks ago"] : ["이번 주", "지난주", "지지난주"];
      const groups = weeks.map((label, i) => {
        const group = document.createElement("optgroup"); group.label = label;
        group.append(new Option(drawLabel(cal.current - i) + " · " + label, cal.current - i));
        return group;
      });
      el("round-select").replaceChildren(...groups);
      el("round-select").value = String(cal.latestDue);
    }
    renderResult(); updateResult(Number(el("round-select").value), {tick});
  }
  const lookup = el("lookup");
  if (lookup) {
    const input = el("lookup-round");
    input.max = Lotto.calendar().current;
    lookup.addEventListener("submit", event => {
      event.preventDefault();
      const round = input.valueAsNumber;
      if (!Number.isInteger(round) || round < 1 || round > Lotto.calendar().current) return;
      const select = el("round-select");
      if (![...select.options].some(o => Number(o.value) === round)) {
        select.querySelector("option[data-history]")?.remove();
        const option = new Option(drawLabel(round), round);
        option.dataset.history = "true";
        select.add(option);
      }
      select.value = String(round);
      renderResult(); updateResult(round);
    });
  }
  el("round-select").addEventListener("change", () => { renderResult(); updateResult(Number(el("round-select").value)); });
  el("draw-detail").addEventListener("click", event => {
    if (event.target.closest(".retry")) updateResult(Number(el("round-select").value), {manual:true});
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshCalendar(); });
  setInterval(() => { if (!document.hidden) refreshCalendar(true); }, minute);
  refreshCalendar();
})();
