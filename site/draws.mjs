import {readFileSync, renameSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import Lotto from "../dist/lotto.js";

const source = "https://smok95.github.io/lotto/results/all.json";
const file = new URL("draws.json", import.meta.url);

function validate(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error("No draw results");
  for (const [index, draw] of rows.entries()) {
    const {round, divisions} = draw;
    const validDivision = value => value === null ||
      (Array.isArray(value) && value.length === 2 && value.every(n => Number.isSafeInteger(n) && n >= 0));
    const [prize, winners] = divisions[0] ?? [0, 0];
    if (!Lotto.validResult({...draw, prize, winners}, index + 1) ||
        divisions.length !== 5 || !divisions.every(validDivision) || !divisions.some(Boolean)) {
      throw new Error("Invalid draw at row " + (index + 1));
    }
  }
  return rows;
}

export function readDraws() {
  return validate(JSON.parse(readFileSync(file, "utf8")));
}

async function updateDraws() {
  const response = await fetch(source, {signal: AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error("Draw data HTTP " + response.status);
  const data = await response.json();
  const rows = validate(data.map(row => ({
    round: row.draw_no,
    date: row.date.slice(0, 10),
    numbers: row.numbers,
    bonus: row.bonus_no,
    divisions: row.divisions.map(d => Object.keys(d).length ? [d.prize, d.winners] : null)
  })).sort((a, b) => a.round - b.round));
  const previous = readDraws();
  if (rows.length < previous.length || rows.length > Lotto.calendar().latestDue) {
    throw new Error("Unexpected draw count " + rows.length);
  }
  for (const [i, old] of previous.entries()) {
    const draw = rows[i];
    if (old.bonus !== draw.bonus || old.numbers.join() !== draw.numbers.join() ||
        old.divisions.some((value, rank) => value && !draw.divisions[rank])) {
      throw new Error("Review changed results for draw " + old.round);
    }
  }
  const temp = new URL("draws.json." + process.pid + ".tmp", import.meta.url);
  writeFileSync(temp, "[\n" + rows.map(row => JSON.stringify(row)).join(",\n") + "\n]\n");
  renameSync(temp, file);
  console.log("Updated through draw " + rows.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await updateDraws();
