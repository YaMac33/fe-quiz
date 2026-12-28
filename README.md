# FEクイズ

基本情報技術者試験の自習用クイズ。GitHub Pages で公開する静的ページ（ビルド不要・外部依存なし）。
成績はブラウザ内（localStorage）にだけ保存される。

ホーム画面では、章ごとにまとめて、または「問題を選ぶ」を開いて1問ずつ、出題する問題を選べる。

## 章を追加する

1. `data/ch01-radix-shift.js` をコピーして `data/ch02-xxx.js` を作る
2. 章の `id`・`title` と問題を書き換える
3. `data/manifest.js` にファイル名を1行追加する
4. `node tools/check.js` で点検する

## 問題の形式

```js
// 選択式（type は省略できる）
{ id: "ch02-001", question: "問題文", choices: ["A", "B"], answer: "A", hint: "任意", explanation: "解説" }
// 入力式
{ id: "ch02-002", type: "input", question: "10進数200を16進数にすると？", answer: "C8", explanation: "解説" }
```

`id` は成績の記録に使うため、公開後は変えない。
