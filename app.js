// daily set: same rounds for everyone, picked from the date (utc).
const PER_DAY = 5;
const $ = id => document.getElementById(id);
const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const today = new Date().toISOString().slice(0, 10);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const body = t => t.split(/\n+/).map(p => '<p>' + esc(p).replace(/\[the subject\]/g, '<span class="redact">subject</span>') + '</p>').join('');
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => (h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0) / 4294967296 }
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1600) }

let pool = [], st = { i: 0, results: [] };
fetch('sample-rounds.json').then(r => r.json()).then(all => {
  // daily set. a day's set is saved the first time it is built, so nothing (refresh, filtering) changes a set already started.
  // rotation: eligible rounds (written before today, utc) sorted oldest first and cut into blocks of PER_DAY.
  // block = day number mod block count, so no round repeats until every full block has been used.
  st = store.get('day:' + today, { i: 0, results: [] });
  if (!st.snap && st.results.length) st = { i: 0, results: [] }; // progress from before sets were saved can't be matched to a set
  if (st.snap && st.snap.length) pool = st.snap;
  else {
    const cutoff = Date.parse(today + 'T00:00:00Z'), ms = r => +String(r.id).slice(1);
    let elig = all.filter(r => ms(r) < cutoff).sort((x, y) => ms(x) - ms(y)); if (elig.length < PER_DAY) elig = all.slice().sort((x, y) => ms(x) - ms(y));
    const blocks = Math.max(1, Math.floor(elig.length / PER_DAY)), day = Math.floor(Date.parse(today + 'T00:00:00Z') / 864e5);
    pool = elig.slice((day % blocks) * PER_DAY, (day % blocks) * PER_DAY + PER_DAY);
    if (pool.length) { st.snap = pool; store.set('day:' + today, st) }
  }
  if (!pool.length) { show('intro'); $('intro').innerHTML = '<h1>two lies<br>and a <em>wiki</em></h1><p class="lede">the first set is being written. check back soon.</p>'; return }
  hud(); st.i >= pool.length ? finish() : st.i > 0 ? round() : intro();
});
function hud() {
  const s = store.get('streak', { n: 0 }); $('streak').innerHTML = ic('flame') + '<b>' + s.n + '</b>'; $('streak').classList.toggle('hot', s.n > 0);
  $('pips').innerHTML = pool.map((_, k) => `<i class="pip ${st.results[k] === true ? 'ok' : st.results[k] === false ? 'no' : k === st.i ? 'now' : ''}"></i>`).join('');
}
function show(id) { for (const s of ['intro', 'game', 'end']) $(s).hidden = s !== id }
function intro() {
  show('intro');
  $('intro').innerHTML = `<div class="hero"><div><h1>two lies<br>and a <em>wiki</em></h1>
  <p class="lede">three encyclopedia-style intros. two are decoys. one is a fact. find the one that is true.</p>
  <ol class="steps"><li><b>1</b> read three pages</li><li><b>2</b> pick the real one</li><li><b>3</b> ${pool.length} rounds a day, keep your streak</li></ol>
  <button class="btn" id="go">play today's set ${ic('arrow')}</button></div>
  <div class="stack" aria-hidden="true">${['a', 'b', 'c'].map((x, k) => `<div class="mini m${k}"><div class="bar"><span>page ${x.toUpperCase()}</span><span class="key">${k + 1}</span></div><div class="ln"><i></i><i></i><i></i><i></i><i style="width:55%"></i></div>${k === 1 ? '<div class="stamp">' + ic('check') + ' real</div>' : ''}</div>`).join('')}</div></div>`;
  $('go').onclick = () => round(true);
}
function round(moveFocus = false) {
  show('game'); const r = pool[st.i]; hud(); $('feedback').textContent = '';
  $('game').innerHTML = `<div class="rh"><h2 id="round-heading" tabindex="-1">round ${st.i + 1} <em>of ${pool.length}</em></h2><p>which one is true? press 1, 2 or 3.</p></div>
  <div class="grid">${r.pages.map((p, k) => `<button class="card" data-k="${k}"><div class="bar"><span>page ${'abc'[k].toUpperCase()}</span><span class="key">${k + 1}</span></div><div class="body">${body(p.text)}</div><div class="foot"></div></button>`).join('')}</div>
  <div class="next" id="next"></div>`;
  document.querySelectorAll('.card').forEach(c => c.onclick = () => pick(+c.dataset.k));
  if (moveFocus) $('round-heading').focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}
let locked = false;
function pick(k) {
  if (locked || st.results.length > st.i) return; locked = true;
  const r = pool[st.i], ok = k === r.answer;
  document.querySelectorAll('.card').forEach((c, j) => {
    const p = r.pages[j], revealed = document.createElement('div');
    revealed.className = 'card done';
    if (j === r.answer) revealed.classList.add('real'); else if (j === k) revealed.classList.add('wrong');
    revealed.append(...c.childNodes);
    revealed.querySelector('.foot').innerHTML = p.real
      ? `<span class="tag" style="color:var(--ok)">${ic('check')} fact</span><span>${esc(p.title)}</span>`
      : `<span class="tag">${ic('bot')} decoy</span><span>${esc(p.title)}</span>`;
    c.replaceWith(revealed);
  });
  st.results.push(ok); st.i++; store.set('day:' + today, st);
  if (st.i === pool.length) countCompletedDay();
  hud();
  document.querySelectorAll('.pip')[st.i - 1].classList.add('pop');
  const last = st.i >= pool.length;
  $('next').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'x')} ${ok ? 'nice, that was the real one' : 'not that one'}</div><button class="btn" id="nx">${last ? 'see result' : 'next round'} ${ic('arrow')}</button>`;
  $('nx').onclick = () => { locked = false; last ? finish(true) : round(true) }; $('nx').focus();
  $('feedback').textContent = `${ok ? 'correct.' : 'incorrect.'} page ${'ABC'[r.answer]} was the real one: ${r.pages[r.answer].title}.`;
}
addEventListener('keydown', e => {
  if (!$('game').hidden && ['1', '2', '3'].includes(e.key)) pick(+e.key - 1);
});
function countCompletedDay() {
  const s = store.get('streak', { n: 0, last: null });
  if (s.last && s.last >= today) return s;
  const y = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  s.n = s.last === y ? s.n + 1 : 1; s.last = today;
  store.set('streak', s);
  return s;
}
function finish(moveFocus = false) {
  show('end'); locked = false;
  const s = countCompletedDay(); hud();
  const n = st.results.filter(Boolean).length, N = pool.length;
  const card = `two lies and a wiki ${today}\n${st.results.map(x => x ? '🟩' : '🟥').join('')} ${n}/${N}\nstreak ${s.n}`;
  $('end').innerHTML = `<div class="rh"><h2 id="result-heading" tabindex="-1">today's <em>set</em></h2><p>${n === N ? 'clean sweep.' : n >= N / 2 ? 'solid read.' : 'they got you today.'}</p></div>
  <div class="score"><span id="sc">0</span><small> / ${N}</small></div>
  <div class="sq">${st.results.map((x, k) => `<i class="${x ? 'ok' : 'no'}" style="animation-delay:${k * 90}ms">${ic(x ? 'check' : 'x')}</i>`).join('')}</div>
  <div class="row"><button class="btn" id="sh">${ic('copy')} copy result</button></div>
  <p class="count">next set in <b id="cd"></b></p>`;
  if (n > 0) { let v = 0; const t = setInterval(() => { $('sc').textContent = ++v; if (v >= n) clearInterval(t) }, 140); }
  $('sh').onclick = () => navigator.clipboard.writeText(card + '\n' + location.origin).then(() => toast('copied'));
  const tick = () => { const d = new Date(), m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) - d, f = x => String(Math.floor(x)).padStart(2, '0'); $('cd').textContent = `${f(m / 36e5)}:${f(m % 36e5 / 6e4)}:${f(m % 6e4 / 1e3)}` };
  tick(); setInterval(tick, 1000);
  if (moveFocus) $('result-heading').focus();
}
