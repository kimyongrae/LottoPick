import Lotto from "../dist/lotto.js";

export function officialUrl(round) {
  return "https://www.dhlottery.co.kr/lt645/result?ltEpsd=" + round;
}

export function archiveFor(lang, labels, messages, base, draws, esc) {
  const ko = lang === "ko";
  const number = new Intl.NumberFormat(ko ? "ko-KR" : "en-US");
  const money = value => ko ? number.format(value) + "원" : "₩" + number.format(value);
  const drawName = round => esc(Lotto.text(messages.drawNumber, {round}));
  const yearName = year => ko ? year + "년" : year;
  const yearPath = year => base + "year/" + year + "/";
  const drawPath = round => base + round + "/";
  const byYear = new Map();
  for (const draw of [...draws].reverse()) {
    const year = draw.date.slice(0, 4);
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(draw);
  }

  function table(rows) {
    return `<table><caption>${esc(labels.archiveCaption)}</caption>
<thead><tr><th scope="col">${esc(labels.draw)}</th><th scope="col">${esc(labels.main)}</th><th scope="col">${esc(labels.bonus)}</th></tr></thead>
<tbody>${rows.map(r => `<tr><th scope="row"><a href="${drawPath(r.round)}">${drawName(r.round)}</a>
<time datetime="${r.date}">${Lotto.drawDate(r.date, lang)}</time></th>
<td><div class="archive-numbers">${r.numbers.map(n => `<span>${n}</span>`).join(" ")}</div></td><td>${r.bonus}</td></tr>`).join("\n")}</tbody></table>`;
  }

  function yearLinks() {
    return `<section class="year-archive"><h2>${ko ? "연도별 당첨번호" : "Results by year"}</h2>
<div class="year-links">${Array.from(byYear.keys(), year => `<a href="${yearPath(year)}">${yearName(year)}</a>`).join("\n")}</div></section>`;
  }

  function index() {
    return `<section class="card archive"><h2>${esc(labels.archived)}</h2>
${table(draws.slice(-5).reverse())}</section>${yearLinks()}`;
  }

  function yearPage(year, rows) {
    const heading = ko ? year + "년 로또 6/45 당첨번호" : "Korean Lotto 6/45 results for " + year;
    const first = rows.at(-1).round, last = rows[0].round;
    const description = ko
      ? `${year}년 로또 제${first}회부터 제${last}회까지 추첨일과 당첨번호, 보너스 번호를 확인하세요. 회차를 선택하면 등수별 당첨금과 당첨 건수를 볼 수 있어요.`
      : `See winning numbers, bonus balls and draw dates for Korean Lotto draws ${first}–${last} in ${year}. Choose a draw for prize amounts and winning lines by tier.`;
    const body = `<section class="card archive">${table(rows)}</section>${yearLinks()}`;
    return {path: yearPath(year), heading, description, body, year};
  }

  function prizeTable(divisions) {
    const ranks = ko ? ["1등","2등","3등","4등","5등"] : ["1st","2nd","3rd","4th","5th"];
    const rows = divisions.map((item, i) => `<tr><th scope="row">${ranks[i]}</th>
<td>${item ? number.format(item[1]) : "—"}</td><td>${item ? money(item[0]) : "—"}</td></tr>`);
    return `<section class="card payouts"><table>
<caption>${ko ? "등수별 당첨금" : "Prize breakdown"}</caption>
<thead><tr><th scope="col">${ko ? "등수" : "Tier"}</th><th scope="col">${ko ? "당첨 건수" : "Winning lines"}</th><th scope="col">${ko ? "한 줄당 당첨금" : "Prize per line"}</th></tr></thead>
<tbody>${rows.join("\n")}</tbody></table>
${divisions.includes(null) ? `<p class="hint">${ko ? "자료에 기록이 없는 항목은 —로 표시했습니다." : "A dash indicates that no data was recorded."}</p>` : ""}</section>`;
  }

  function drawPage(draw) {
    const {round, date, numbers, bonus, divisions} = draw;
    const year = date.slice(0, 4);
    const displayDate = Lotto.drawDate(date, lang);
    const heading = ko ? `로또 제${round}회 당첨번호` : `Korean Lotto 6/45 draw ${round} results`;
    const first = divisions[0];
    let description = ko
      ? `로또 제${round}회 추첨일 ${displayDate} 당첨번호 ${numbers.join(", ")} · 보너스 번호 ${bonus}.`
      : `Korean Lotto draw ${round} on ${displayDate} had winning numbers ${numbers.join(", ")} and bonus ball ${bonus}.`;
    if (first) {
      description += ko
        ? ` 1등은 ${number.format(first[1])}건이며 한 줄당 당첨금은 ${money(first[0])}입니다.`
        : ` First prize was ${money(first[0])} per line (${number.format(first[1])} winning ${first[1] === 1 ? "line" : "lines"}).`;
    }
    const ball = n => `<span class="ball ${Lotto.color(n)}">${n}</span>`;
    const source = officialUrl(round);
    const body = `<section class="hero draw-summary" aria-label="${esc(labels.main)}">
<time datetime="${date}">${displayDate}</time>
<div class="win-balls">${numbers.map(ball).join(" ")} <span class="plus">+</span> ${ball(bonus)} <span class="bonus-caption">${esc(labels.bonus)}</span></div>
<a href="${source}" target="_blank" rel="noopener noreferrer">${esc(labels.operator)} <svg class="icon" aria-hidden="true"><use href="#i-external"/></svg></a></section>
${prizeTable(divisions)}
<nav class="adjacent" aria-label="${ko ? "다른 회차" : "Other draws"}">
${round > 1 ? `<a rel="prev" href="${drawPath(round - 1)}">← ${drawName(round - 1)}</a>` : ""}
<a href="${yearPath(year)}">${ko ? yearName(year) + " 전체 보기" : "All " + year + " draws"}</a>
${round < draws.length ? `<a rel="next" href="${drawPath(round + 1)}">${drawName(round + 1)} →</a>` : ""}
</nav>`;
    return {path: drawPath(round), heading, description, body, year, source, round};
  }

  function* pages() {
    for (const [year, rows] of byYear) yield yearPage(year, rows);
    for (const draw of draws) yield drawPage(draw);
  }
  return {index, pages, yearPath, yearName};
}
