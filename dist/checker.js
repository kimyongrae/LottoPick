"use strict";

(() => {
  const en = document.documentElement.lang === "en";
  const form = document.getElementById("check-form");
  const input = document.getElementById("ticket");
  const output = document.getElementById("check-output");
  let draw, submitted = false;

  function compare() {
    const parts = input.value.trim().split(/[\s,，]+/);
    const numbers = parts.map(Number);
    if (parts.length !== 6 || parts.some(s => !/^\d{1,2}$/.test(s)) ||
        numbers.some(n => n < 1 || n > 45) || new Set(numbers).size !== 6) {
      output.textContent = en ? "Enter six different whole numbers from 1 to 45." : "1부터 45까지 서로 다른 숫자 6개를 입력하세요.";
      return;
    }
    if (!draw?.result) {
      output.textContent = en ? "Waiting for the selected draw result." : "선택한 회차의 당첨번호를 기다리고 있어요.";
      return;
    }
    const matches = draw.result.numbers.filter(n => numbers.includes(n));
    const bonus = numbers.includes(draw.result.bonus);
    const tiers = en ? ["No prize", "First prize", "Second prize", "Third prize", "Fourth prize", "Fifth prize"]
                     : ["미당첨", "1등", "2등", "3등", "4등", "5등"];
    const tier = [0, 0, 0, 5, 4, bonus ? 2 : 3, 1][matches.length];
    const list = matches.length ? " (" + matches.join(", ") + ")" : "";
    output.textContent = en
      ? "Draw " + draw.round + " · " + tiers[tier] + " · Main matches: " + matches.length + list + " · Bonus: " + (bonus ? "yes" : "no")
      : "제" + draw.round + "회 · " + tiers[tier] + " · 당첨번호 " + matches.length + "개 일치" + list + " · 보너스 " + (bonus ? "일치" : "불일치");
  }
  document.addEventListener("draw-update", event => {
    draw = event.detail;
    if (submitted) compare();
  });
  input.addEventListener("input", () => { submitted = false; output.textContent = ""; });
  form.addEventListener("submit", event => { event.preventDefault(); submitted = true; compare(); });
})();
