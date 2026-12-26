"use strict";

const Lotto = (() => {
  const day = 86400000;
  const week = day * 7;
  const koreaOffset = 9 * 3600000;
  const firstSaturday = Date.UTC(2002, 11, 7);
  const drawTimeUtc = (11 * 60 + 35) * 60000;
  const colorNames = ["yellow", "blue", "red", "gray", "green"];
  const palette = [
    ["#ffcf4f", "#574000"], ["#74bcfa", "#153f61"], ["#ff959a", "#6b202d"],
    ["#b2b6c3", "#353948"], ["#79d1a4", "#154d39"]
  ];
  // Verified published results keep the matching weeks usable offline.
  const snapshots = [
    { round: 1253, date: "2026-12-05", numbers: [6,12,16,20,32,41], bonus: 18, prize: 1681434985, winners: 16 },
    { round: 1252, date: "2026-11-28", numbers: [9,19,23,28,33,44], bonus: 43, prize: 1759099758, winners: 16 },
    { round: 1251, date: "2026-11-21", numbers: [14,18,19,29,40,45], bonus: 1, prize: 2068843286, winners: 14 }
  ];

  function calendar(now = Date.now()) {
    const koreanDay = Math.floor((now + koreaOffset) / day) * day;
    const mondayIndex = (new Date(koreanDay).getUTCDay() + 6) % 7;
    const saturday = koreanDay + (5 - mondayIndex) * day;
    const current = 1 + Math.round((saturday - firstSaturday) / week);
    const due = now >= saturday + drawTimeUtc;
    const upcomingDay = saturday + (due ? week : 0);
    return { current, latestDue: due ? current : current - 1, next: due ? current + 1 : current,
      daysLeft: (upcomingDay - koreanDay) / day, upcomingDay };
  }

  function dateOf(round) {
    return new Date(firstSaturday + (round - 1) * week).toISOString().slice(0, 10);
  }

  function validGame(numbers) {
    return Array.isArray(numbers) && numbers.length === 6 &&
      numbers.every((n, i) => Number.isInteger(n) && n >= 1 && n <= 45 && (!i || n > numbers[i - 1]));
  }

  function validResult(result, round) {
    return result && result.round === round && result.date === dateOf(round) &&
      validGame(result.numbers) && Number.isInteger(result.bonus) && result.bonus >= 1 &&
      result.bonus <= 45 && !result.numbers.includes(result.bonus) &&
      Number.isSafeInteger(result.prize) && result.prize >= 0 &&
      Number.isSafeInteger(result.winners) && result.winners >= 0;
  }

  function randomIndex(size) {
    const limit = 0x100000000 - (0x100000000 % size);
    const bytes = new Uint32Array(1);
    do { crypto.getRandomValues(bytes); } while (bytes[0] >= limit);
    return bytes[0] % size;
  }

  function drawGame() {
    const pool = Array.from({length: 45}, (_, i) => i + 1);
    const numbers = [];
    for (let i = 0; i < 6; i++) numbers.push(pool.splice(randomIndex(pool.length), 1)[0]);
    return numbers.sort((a, b) => a - b);
  }

  function createBatch(count, at = Date.now()) {
    if (!Number.isInteger(count) || count < 1 || count > 20) throw new RangeError("1~20개까지 뽑을 수 있습니다.");
    return { at, round: calendar(at).next, games: Array.from({length: count}, drawGame) };
  }

  async function fetchResult(round) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("https://smok95.github.io/lotto/results/" + round + ".json",
        {signal: controller.signal, credentials: "omit", cache: "no-cache"});
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("결과 미수신");
      const data = await response.json();
      const first = data.divisions?.[0];
      const result = {round: data.draw_no, date: data.date?.slice(0,10), numbers: data.numbers,
        bonus: data.bonus_no, prize: first?.prize, winners: first?.winners};
      if (!validResult(result, round)) throw new Error("회차 자료 불일치");
      return result;
    } finally { clearTimeout(timeout); }
  }

  const formatter = new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul", year:"numeric", month:"2-digit",
    day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"});
  const stamp = at => formatter.format(at);
  const englishStamp = new Intl.DateTimeFormat("en-US", {
    timeZone:"Asia/Seoul", month:"short", day:"numeric", year:"numeric",
    hour:"numeric", minute:"2-digit", second:"2-digit", hour12:true
  });
  const sheetDate = (at,lang) => lang === "en" ? englishStamp.format(at) : stamp(at);
  const drawDates = {
    ko: new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul", year:"numeric", month:"2-digit", day:"2-digit"}),
    en: new Intl.DateTimeFormat("en-US", {timeZone:"Asia/Seoul", year:"numeric", month:"short", day:"numeric"})
  };
  const drawDate = (iso,lang) => drawDates[lang].format(new Date(iso + "T00:00:00+09:00"));
  function validateNumber(input, message) {
    input.setCustomValidity("");
    if (!input.validity.valid) input.setCustomValidity(text(message, {max:input.max}));
  }
  const letter = index => String.fromCharCode(65 + index);
  const colorIndex = n => Math.floor((n - 1) / 10);
  let pageCopy;
  const copy = () => pageCopy ??= JSON.parse(document.getElementById("site-copy").textContent);
  const text = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? values[key] : match);
  return {copy, text, calendar, dateOf, snapshots, validResult, createBatch, fetchResult, stamp, sheetDate, drawDate, validateNumber, letter,
    color: n => colorNames[colorIndex(n)], colors: n => palette[colorIndex(n)]};
})();

// The static build also renders the published draw snapshots.
if (typeof module !== "undefined") module.exports = Lotto;
