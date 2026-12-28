// 問題データの点検： node tools/check.js
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "data");
const chapters = [];
global.window = {};
global.registerChapter = (c) => chapters.push(c);
const run = (f) => eval(fs.readFileSync(path.join(dir, f), "utf8"));
run("manifest.js");
window.QUIZ_FILES.forEach(run);

const errors = [];
const ids = new Set();
const unique = (id, where) => { if (!id || ids.has(id)) errors.push(`${where}: id がないか重複`); ids.add(id); };
for (const c of chapters) {
  unique(c.id, c.title);
  for (const q of c.questions) {
    unique(q.id, c.title);
    if (!q.question) errors.push(`${q.id}: question がない`);
    const type = q.type || "choice";
    if (type === "choice") {
      if (!Array.isArray(q.choices) || q.choices.filter((x) => x === q.answer).length !== 1)
        errors.push(`${q.id}: answer が choices に1つだけ含まれていない`);
    } else if (type === "input") {
      if (![].concat(q.answer).every((a) => typeof a === "string" && a)) errors.push(`${q.id}: answer がない`);
    } else errors.push(`${q.id}: 未対応の type ${type}`);
  }
}
for (const f of fs.readdirSync(dir))
  if (f !== "manifest.js" && !window.QUIZ_FILES.includes(f)) errors.push(`${f}: manifest.js に未登録`);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`OK: ${chapters.length}章 ${chapters.reduce((n, c) => n + c.questions.length, 0)}問`);
