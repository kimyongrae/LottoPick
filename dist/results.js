"use strict";

(() => {
  const el = id => document.getElementById(id);
  const skip = document.querySelector(".skip");
  skip.addEventListener("click", event => {
    event.preventDefault();
    el("main").focus({preventScroll:true});
    el("main").scrollIntoView({block:"start"});
  });
  skip.hidden = false;
  const en = document.documentElement.lang === "en";
  const copy = Lotto.copy();
  const drawLabel = round => Lotto.text(copy.drawNumber, {round});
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
    const date = Lotto.drawDate(Lotto.dateOf(round), document.documentElement.lang);
    el("draw-date").textContent = Lotto.text(future ? copy.dateScheduled : copy.dateDrawn, {date});
    el("official").href = "https://www.dhlottery.co.kr/lt645/result?ltEpsd=" + (future ? Lotto.calendar().latestDue : round);
    const input = el("lookup-round");
    if (input) {
      if (document.activeElement !== input) input.value = round;
      Lotto.validateNumber(input, copy.lookupError);
    }
    const prize = el("prize");
    prize.hidden = !result;
    if (result) {
      const digits = n => n.toLocaleString(en ? "en-US" : "ko-KR");
      const prizeText = en && result.winners === 1 ? copy.prizeAmountOne : copy.prizeAmount;
      el("prize-value").textContent = Lotto.text(prizeText, {amount:digits(result.prize), winners:digits(result.winners)});
      el("draw-detail").innerHTML = '<div class="win-balls">' + result.numbers.map(ball).join("") +
        '<span class="plus">+</span>' + ball(result.bonus) + '<span class="bonus-caption"></span></div>';
      el("draw-detail").querySelector(".bonus-caption").textContent = copy.bonus;
    } else {
      const loading = requests.has(round);
      const status = document.createElement("div");
      status.className = "pending";
      status.textContent = future ? copy.scheduled : loading ? copy.loading : entry.pending ? copy.pending : copy.resultError;
      if (!future && !loading && !entry.pending) {
        const retry = document.createElement("button");
        retry.className = "retry";
        retry.type = "button";
        retry.textContent = copy.retry;
        status.append(" ", retry);
      }
      el("draw-detail").replaceChildren(status);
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
    const changed = currentWeek !== cal.current || lastDue !== cal.latestDue;
    if (changed) {
      currentWeek = cal.current; lastDue = cal.latestDue;
      if (el("lookup-round")) el("lookup-round").max = cal.current;
      const weeks = [copy.thisWeek, copy.lastWeek, copy.twoWeeksAgo];
      const options = weeks.map((label, i) => new Option(drawLabel(cal.current - i) + " · " + label, cal.current - i));
      el("round-select").replaceChildren(...options);
      el("round-select").value = String(cal.latestDue);
    }
    if (changed || !tick) renderResult();
    updateResult(Number(el("round-select").value), {tick});
  }
  const lookup = el("lookup");
  if (lookup) {
    const input = el("lookup-round");
    input.max = Lotto.calendar().current;
    input.addEventListener("input", () => Lotto.validateNumber(input, copy.lookupError));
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
  window.addEventListener("storage", event => {
    if (event.key === resultPrefix + el("round-select").value) renderResult();
  });
  setInterval(() => { if (!document.hidden) refreshCalendar(true); }, minute);
  refreshCalendar();
})();
