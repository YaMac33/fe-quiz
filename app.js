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
  // 選択の状態。ページを開いている間は、出題画面から戻っても残る
  const excluded = new Set(); // 選択から外した問題の id
  const opened = new Set(); // 一覧を開いている章の id
  let shuffled = false;

  function home() {
    const picked = () => chapters.flatMap((c) => c.questions).filter((q) => !excluded.has(q.id));
    const start = (list) => quiz(shuffled ? shuffle(list) : list);
    const isWeak = (q) => records[q.id] && records[q.id].last === false;
    const setPicked = (questions, on) => questions.forEach((q) => (on ? excluded.delete(q.id) : excluded.add(q.id)));

    const refreshers = [];
    const refresh = () => refreshers.forEach((f) => f());

    // 章のチェックでまとめて、一覧を開けば1問ずつ選べる
    const chapterCard = (c) => {
      const check = el("input", { type: "checkbox" });
      check.onchange = () => { setPicked(c.questions, check.checked); refresh(); };
      const done = c.questions.filter((q) => records[q.id] && records[q.id].last).length;
      const summary = el("summary");
      const rows = c.questions.map((q) => {
        const box = el("input", { type: "checkbox" });
        box.onchange = () => { setPicked([q], box.checked); refresh(); };
        refreshers.push(() => { box.checked = !excluded.has(q.id); });
        const r = records[q.id];
        const status = !r ? "未回答" : r.last ? "正解" : "不正解";
        return el("label", { className: "pick" }, box,
          el("span", { className: "pick-text" },
            el("span", { className: "sub", textContent: `${q.id.split("-").pop()}・${status}` }),
            el("span", { className: "pick-q", textContent: q.question })));
      });
      const details = el("details", { open: opened.has(c.id) }, summary, ...rows);
      details.ontoggle = () => (details.open ? opened.add(c.id) : opened.delete(c.id));
      refreshers.push(() => {
        const n = c.questions.filter((q) => !excluded.has(q.id)).length;
        check.checked = n === c.questions.length;
        check.indeterminate = n > 0 && n < c.questions.length;
        summary.textContent = `問題を選ぶ（${n}/${c.questions.length}問を選択中）`;
      });
      return el("div", { className: "card" },
        el("label", { className: "chapter" }, check, `${c.title}（正解 ${done}/${c.questions.length}）`), details);
    };

    const bulk = (text, on) => {
      const b = el("button", { type: "button", textContent: text });
      b.onclick = () => { chapters.forEach((c) => setPicked(c.questions, on)); refresh(); };
      return b;
    };
    const random = el("input", { type: "checkbox", checked: shuffled });
    random.onchange = () => { shuffled = random.checked; };

    const go = el("button", { className: "main" });
    go.onclick = () => start(picked());
    const weak = el("button");
    weak.onclick = () => start(picked().filter(isWeak));
    refreshers.push(() => {
      const list = picked();
      const weakCount = list.filter(isWeak).length;
      go.textContent = list.length ? `はじめる（${list.length}問）` : "問題を選んでください";
      go.disabled = !list.length;
      weak.textContent = `間違えた問題だけ（${weakCount}）`;
      weak.disabled = !weakCount;
    });
    const reset = el("button", { textContent: "成績を消す" });
    reset.onclick = () => { if (confirm("成績をすべて消しますか？")) { records = {}; save(); home(); } };

    app.replaceChildren(
      el("div", { className: "row bulk" }, bulk("すべて選ぶ", true), bulk("すべて外す", false)),
      ...chapters.map(chapterCard),
      el("label", {}, random, "問題の順番をシャッフルする"),
      el("div", { className: "row" }, weak, reset),
      el("div", { className: "row actions" }, go),
    );
    refresh();
    window.scrollTo(0, 0);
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
    const back = el("button", { textContent: "問題の選択へ" });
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
