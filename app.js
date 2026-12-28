"use strict";
// 画面と出題の処理。問題を足すときは、このファイルは触らず data/ だけを編集する。
(() => {
  const STORE_KEY = "feQuiz.v1";
  const app = document.getElementById("app");
  const chapters = [];

  // data/*.js はこの関数を呼んで章を登録する
  window.registerChapter = (chapter) => chapters.push(chapter);

  // ---- 成績の保存（このブラウザの中だけ） ----
  let records = {};
  try { records = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(records)); } catch (e) {} };

  // ---- 部品 ----
  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }
  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const normalize = (s) => String(s).normalize("NFKC").replace(/\s/g, "").toUpperCase();

  // ---- 問題の形式。新しい形式はここに1つ足す ----
  const types = {
    // 4択など。answer は choices の中の正しい文字列
    choice(q, box, done) {
      const buttons = shuffle(q.choices).map((text) => {
        const b = el("button", { className: "opt", type: "button", textContent: text });
        b.onclick = () => {
          buttons.forEach((x) => {
            x.disabled = true;
            if (x.textContent === q.answer) x.classList.add("ok");
          });
          if (text !== q.answer) b.classList.add("ng");
          done(text === q.answer);
        };
        return b;
      });
      box.append(...buttons);
    },
    // 入力式。answer は正解の文字列（複数あれば配列）。全角・半角と大文字・小文字は区別しない
    input(q, box, done) {
      const answers = [].concat(q.answer);
      const field = el("input", { type: "text", autocomplete: "off", placeholder: "答えを入力" });
      const button = el("button", { textContent: "答える" });
      const form = el("form", {}, field, el("div", { className: "row" }, button));
      form.onsubmit = (event) => {
        event.preventDefault();
        if (!field.value.trim()) return;
        const correct = answers.some((a) => normalize(a) === normalize(field.value));
        field.disabled = button.disabled = true;
        field.classList.add(correct ? "ok" : "ng");
        if (!correct) form.append(el("div", { textContent: "正解：" + answers[0] }));
        done(correct);
      };
      box.append(form);
    },
  };

  // ---- ホーム画面 ----
  function home() {
    const all = chapters.flatMap((c) => c.questions);
    const selected = new Set(chapters.map((c) => c.id));
    const random = el("input", { type: "checkbox" });
    const picked = () => chapters.filter((c) => selected.has(c.id)).flatMap((c) => c.questions);
    const start = (list) => list.length && quiz(random.checked ? shuffle(list) : list);
    const isWeak = (q) => records[q.id] && records[q.id].last === false;

    const list = el("div", { className: "card" }, el("div", { className: "sub", textContent: "出題する章" }));
    chapters.forEach((c) => {
      const check = el("input", { type: "checkbox", checked: true });
      check.onchange = () => (check.checked ? selected.add(c.id) : selected.delete(c.id));
      const done = c.questions.filter((q) => records[q.id] && records[q.id].last).length;
      list.append(el("label", {}, check, `${c.title}（正解 ${done}/${c.questions.length}）`));
    });

    const all_ = el("button", { className: "main", textContent: "はじめる" });
    all_.onclick = () => start(picked());
    const weakCount = all.filter(isWeak).length;
    const weak = el("button", { textContent: `間違えた問題だけ（${weakCount}）`, disabled: !weakCount });
    weak.onclick = () => start(picked().filter(isWeak));
    const reset = el("button", { textContent: "成績を消す" });
    reset.onclick = () => { if (confirm("成績をすべて消しますか？")) { records = {}; save(); home(); } };

    app.replaceChildren(
      list,
      el("label", {}, random, "問題の順番をシャッフルする"),
      el("div", { className: "row" }, all_, weak, reset),
    );
  }

  // ---- 出題画面 ----
  function quiz(questions, index = 0, wrong = []) {
    if (index >= questions.length) return result(questions, wrong);
    const q = questions[index];
    const card = el("div", { className: "card" },
      el("div", { className: "sub", textContent: `${index + 1} / ${questions.length}` }),
      el("div", { className: "q", textContent: q.question }));
    const hint = q.hint && el("details", {}, el("summary", { textContent: "ヒント" }), el("div", { textContent: q.hint }));
    const after = el("div");
    const quit = el("button", { textContent: "中断して戻る" });
    quit.onclick = home;

    types[q.type || "choice"](q, card, (correct) => {
      const r = records[q.id] || { right: 0, wrong: 0 };
      correct ? r.right++ : r.wrong++;
      r.last = correct;
      records[q.id] = r;
      save();
      if (!correct) wrong.push(q);
      const next = el("button", { className: "main", textContent: index + 1 < questions.length ? "次へ" : "結果を見る" });
      next.onclick = () => quiz(questions, index + 1, wrong);
      after.append(
        el("div", { className: "verdict", textContent: correct ? "正解！" : "不正解" }),
        el("div", { className: "explain", textContent: q.explanation || "" }),
        el("div", { className: "row" }, next));
    });

    card.append(...[hint, after].filter(Boolean));
    app.replaceChildren(card, quit);
    window.scrollTo(0, 0);
  }

  // ---- 結果画面 ----
  function result(questions, wrong) {
    const retry = el("button", { className: "main", textContent: "間違えた問題をもう一度", disabled: !wrong.length });
    retry.onclick = () => quiz(shuffle(wrong));
    const back = el("button", { textContent: "章の選択へ" });
    back.onclick = home;
    app.replaceChildren(
      el("div", { className: "card" },
        el("div", { className: "q", textContent: `${questions.length}問中 ${questions.length - wrong.length}問正解` })),
      el("div", { className: "row" }, retry, back));
  }

  // ---- 章ファイルを順に読み込んで開始 ----
  function load(files, i = 0) {
    if (i >= files.length) return home();
    const script = el("script", { src: "data/" + files[i] });
    script.onload = () => load(files, i + 1);
    script.onerror = () => { app.textContent = `data/${files[i]} を読み込めませんでした。`; };
    document.body.append(script);
  }
  load(window.QUIZ_FILES || []);
})();
