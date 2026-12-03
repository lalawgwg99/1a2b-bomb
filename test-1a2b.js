'use strict';
/* 1A2B 拆彈 — 單元測試 */
const fs = require('fs');

/* ---------- DOM / 環境 stub ---------- */
class El {
  constructor(tag) {
    this.tagName = tag || 'div';
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this._text = '';
    this._html = '';
    this.onclick = null;
    this.offsetWidth = 100;
    const set = new Set();
    this.classList = {
      add: c => set.add(c),
      remove: c => set.delete(c),
      contains: c => set.has(c),
      toggle: (c, force) => { if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); } else if (force) set.add(c); else set.delete(c); }
    };
    this._set = set;
  }
  set className(v) { this._set.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => this._set.add(c)); }
  get className() { return [...this._set].join(' '); }
  set textContent(v) { this._text = String(v); }
  get textContent() { return this._text; }
  set innerHTML(v) { this._html = String(v); if (v === '') this.children = []; }
  get innerHTML() { return this._html; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
  addEventListener() {}
}
const els = {};
global.document = {
  getElementById: id => (els[id] || (els[id] = new El('div'))),
  createElement: tag => new El(tag),
  addEventListener: () => {}
};
const store = new Map();
global.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v))
};
let timers = [];
global.setTimeout = (fn, ms) => { timers.push(fn); return timers.length; };
function flushTimers() {
  let guard = 0;
  while (timers.length && guard++ < 50) {
    const batch = timers; timers = [];
    batch.forEach(fn => fn());
  }
}

/* ---------- 載入遊戲 script ---------- */
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error('找不到 script'); process.exit(1); }
eval(m[1] + '\n;globalThis.__api = { S, scoreGuess, genAnswer, digitLenFor, guessLimitFor, scoreForSolve, explainGuess, stripTags, startGame, pressDigit, pressBack, submitGuess, newBomb };');
const A = globalThis.__api;

/* ---------- 斷言工具 ---------- */
let pass = 0, fail = 0;
function eq(actual, expected, name) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { pass++; } else { fail++; console.log('FAIL', name, '— 期望', JSON.stringify(expected), '實際', JSON.stringify(actual)); }
}
function ok(cond, name) {
  if (cond) { pass++; } else { fail++; console.log('FAIL', name); }
}
function includes(s, sub, name) { ok(String(s).includes(sub), name + '（應含「' + sub + '」）'); }

/* ---------- T1 scoreGuess ---------- */
eq(A.scoreGuess([3,8,5,2],[3,8,2,5]), {a:2,b:2}, 'T1 2A2B');
eq(A.scoreGuess([3,8,5,2],[3,8,5,2]), {a:4,b:0}, 'T1 4A0B');
eq(A.scoreGuess([3,8,5,2],[1,4,6,7]), {a:0,b:0}, 'T1 0A0B');
eq(A.scoreGuess([3,8,5,2],[2,5,8,3]), {a:0,b:4}, 'T1 0A4B');
eq(A.scoreGuess([3,8,5,2],[3,1,4,6]), {a:1,b:0}, 'T1 1A0B');
eq(A.scoreGuess([0,1,2,3,4,5],[5,4,3,2,1,0]), {a:0,b:6}, 'T1 六位全反轉');

/* ---------- T2 genAnswer ---------- */
for (const len of [4,5,6]) {
  const ans = A.genAnswer(len);
  eq(ans.length, len, 'T2 長度 ' + len);
  eq(new Set(ans).size, len, 'T2 不重複 ' + len);
  ok(ans.every(d => d >= 0 && d <= 9), 'T2 範圍 ' + len);
}
const det = A.genAnswer(4, () => 0.5);
eq(new Set(det).size, 4, 'T2 固定 rng 仍不重複');

/* ---------- T3 難度曲線 ---------- */
eq([0,1,2,3,4,10].map(A.digitLenFor), [4,4,5,5,6,6], 'T3 digitLenFor');
eq([4,5,6].map(A.guessLimitFor), [8,9,10], 'T3 guessLimitFor');

/* ---------- T4 計分 ---------- */
eq(A.scoreForSolve(4,1,7,0), {total:525, comboAfter:1}, 'T4 一猜中');
eq(A.scoreForSolve(4,5,3,2), {total:445, comboAfter:0}, 'T4 五猜連擊歸零');
eq(A.scoreForSolve(6,4,6,3), {total:770, comboAfter:4}, 'T4 六位四猜');

/* ---------- T5 文字說明 ---------- */
includes(A.explainGuess(4,0,4,3), '全中', 'T5 全中');
includes(A.explainGuess(0,0,4,5), '全都不在密碼裡', 'T5 0A0B');
includes(A.explainGuess(0,4,4,5), '只差排列順序', 'T5 0A4B');
includes(A.explainGuess(3,0,4,5), '只差最後一個位置', 'T5 3A');
includes(A.explainGuess(2,0,4,5), '其餘 2 個不在密碼裡', 'T5 2A0B');
includes(A.explainGuess(0,2,4,5), '位置全錯', 'T5 0A2B');
includes(A.explainGuess(2,1,4,5), '剩下 1 個不在密碼裡', 'T5 2A1B');
includes(A.explainGuess(1,1,4,1), '最後一次機會', 'T5 剩一次警告');
includes(A.explainGuess(1,1,4,2), '只剩兩次', 'T5 剩兩次警告');
ok(!A.explainGuess(4,0,4,0).includes('最後一次'), 'T5 全中不警告');

/* ---------- T6 輸入驗證 ---------- */
A.startGame();
eq(A.S.playing, true, 'T6 開局 playing');
eq(A.S.len, 4, 'T6 開局 4 位');
eq(A.S.guessesLeft, 8, 'T6 開局 8 次');
A.S.answer = [3,8,5,2];
eq(A.submitGuess(), null, 'T6 未填滿送出回 null');
eq(A.pressDigit(3), true, 'T6 按 3');
eq(A.pressDigit(3), false, 'T6 重複數字拒絕');
A.pressDigit(8); A.pressDigit(2); A.pressDigit(5);
eq(A.pressDigit(1), false, 'T6 超過位數拒絕');
eq(A.pressBack(), true, 'T6 退格');
eq(A.S.input, [3,8,2], 'T6 退格後輸入');
A.pressDigit(5);

/* ---------- T7 猜錯流程 ---------- */
const r1 = A.submitGuess();
eq({a:r1.a, b:r1.b}, {a:2,b:2}, 'T7 猜錯結果 2A2B');
eq(r1.guessesLeft, 7, 'T7 次數扣一');
eq(A.S.history.length, 1, 'T7 紀錄一筆');
includes(r1.explain, '2A2B', 'T7 說明含 2A2B');
ok(A.S.history[0].text.length > 5, 'T7 紀錄有文字說明');
eq(A.S.input, [], 'T7 送出後清空輸入');

/* ---------- T8 猜中與進階 ---------- */
[3,8,5,2].forEach(d => A.pressDigit(d));
const r2 = A.submitGuess();
eq(r2.solved, true, 'T8 猜中');
eq(r2.points, 510, 'T8 得分 510（400+6*15+20）');
eq(A.S.bombs, 1, 'T8 炸彈數 1');
eq(A.S.combo, 1, 'T8 連擊 1');
flushTimers();
eq(A.S.len, 4, 'T8 第二顆仍 4 位');
eq(A.S.guessesLeft, 8, 'T8 第二顆次數重置');
eq(A.S.history.length, 0, 'T8 第二顆紀錄清空');
A.S.answer.slice().forEach(d => A.pressDigit(d));
const r3 = A.submitGuess();
eq(r3.points, 400 + 7*15 + 40, 'T8 一猜中得分含連擊 x2');
eq(A.S.combo, 2, 'T8 連擊 2');
flushTimers();
eq(A.S.len, 5, 'T8 第三顆變 5 位');
eq(A.S.guessLimit, 9, 'T8 五位 9 次');

/* ---------- T9 連擊歸零 ---------- */
const ans5 = A.S.answer.slice();
const wrong5 = [0,1,2,3,4,5,6,7,8,9].filter(d => !ans5.includes(d)).slice(0,5);
for (let i = 0; i < 4; i++) { wrong5.forEach(d => A.pressDigit(d)); A.submitGuess(); }
ans5.forEach(d => A.pressDigit(d));
A.submitGuess();
eq(A.S.combo, 0, 'T9 五猜才中連擊歸零');
eq(A.S.bombs, 3, 'T9 炸彈數 3');
flushTimers();
eq(A.S.len, 5, 'T9 第四顆仍 5 位');

/* ---------- T10 爆炸結局 ---------- */
const ansNow = A.S.answer.slice();
const wrongNow = [0,1,2,3,4,5,6,7,8,9].filter(d => !ansNow.includes(d)).slice(0, A.S.len);
let lastR = null;
while (A.S.playing) {
  wrongNow.forEach(d => A.pressDigit(d));
  lastR = A.submitGuess();
}
eq(lastR.exploded, true, 'T10 次數用完爆炸');
eq(A.S.playing, false, 'T10 遊戲結束');
flushTimers();
eq(els['overScreen'].classList.contains('hidden'), false, 'T10 結算畫面顯示');
includes(els['answerReveal'].innerHTML, ansNow.join(' '), 'T10 公布密碼');
const saved = JSON.parse(store.get('1a2b_bomb_v1'));
eq(saved.best, A.S.score, 'T10 最佳紀錄存檔');
eq(saved.bestBombs, 3, 'T10 最佳炸彈數存檔');
eq(A.submitGuess(), null, 'T10 結束後送出無效');
eq(A.pressDigit(1), false, 'T10 結束後按鍵無效');

/* ---------- T11 再開一局 ---------- */
A.startGame();
eq(A.S.score, 0, 'T11 分數重置');
eq(A.S.bombs, 0, 'T11 炸彈重置');
eq(A.S.len, 4, 'T11 回到 4 位');

console.log('\n結果：' + pass + ' 過 / ' + fail + ' 敗');
process.exit(fail ? 1 : 0);
