import { simulate, paymentFor } from './calc.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function span(months) {
  const y = Math.floor(months / 12), m = months % 12;
  const years = y ? `${y} ${y === 1 ? 'year' : 'years'}` : '', rest = m ? `${m} ${m === 1 ? 'month' : 'months'}` : '';
  return [years, rest].filter(Boolean).join(' and ') || '0 months';
}
const UNITS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000];

(async () => {
await document.fonts.load('800 40px Bricolage').catch(() => {});
let stage = null;
try { stage = createScene($('stage'), { reduced }); } catch { document.body.classList.add('flat'); }

// US averages: balance from TransUnion (Q2 2026), APR from the Fed's G.19 (Q3 2026).
const card = { debt: 6610, rate: 22.36, floor: 40 };
let pay = null;           // null: minimum only
let base, now, unit;      // result at the minimum, chosen result, what each bill is worth
let sceneHeight = 0;
let clock = 0, length = 0, playing = false;

const counts = (r) => [Math.max(1, Math.round(card.debt / unit)), Math.round(r.cost / unit)];

function compute() {
  base = simulate({ ...card });
  now = pay == null ? base : simulate({ ...card, payment: pay });
  unit = UNITS.find((u) => (card.debt + base.cost) / u <= 420) ?? UNITS.at(-1);
}

// The slider runs from the first minimum payment to paying it all at once.
const top = () => card.debt * (1 + card.rate / 1200);
const three = () => Math.max(neat(base.first), Math.ceil(paymentFor(card.debt, card.rate, 36)));
const neat = (n) => { const s = n < 500 ? 1 : n < 2000 ? 5 : n < 20000 ? 50 : 500; return Math.ceil(n / s) * s; };
const fromSlider = (v) => (v <= 0 ? null : v >= 100 ? Math.ceil(top()) : Math.min(Math.ceil(top()), neat(base.first * (top() / base.first) ** ((v - 1) / 99))));
const toSlider = (p) => (p == null ? 0 : Math.max(1, Math.min(100, 1 + 99 * Math.log(p / base.first) / Math.log(top() / base.first))));

function words() {
  $('debtOut').textContent = money(card.debt);
  $('paidOut').textContent = money(now.paid);
  $('time').textContent = `You’re done in ${span(now.months)}.`;
  $('bank').textContent = now.cost < 1 ? 'You pay no interest.' : `${money(now.cost)} of that is interest.`;
  const saved = base.cost - now.cost;
  $('saved').textContent = pay == null
    ? (card.rate ? `Pay ${money(neat(base.first))} every month and never lower it, and you’re done in ${span(simulate({ ...card, payment: neat(base.first) }).months)}.` : '')
    : saved > 1 ? `You save ${money(saved)} and ${span(base.months - now.months)} compared with paying the minimum.` : '';
  $('payOut').textContent = pay == null ? `Starts at ${money(base.first)} and shrinks` : `${money(pay)} every month`;
  $('payRange').value = toSlider(pay);
  $('payRange').setAttribute('aria-valuetext', pay == null ? 'Minimum only' : `${money(pay)} every month`);
  $('onlyMin').setAttribute('aria-pressed', pay == null);
  $('same').setAttribute('aria-pressed', pay === neat(base.first));
  $('three').setAttribute('aria-pressed', pay != null && pay !== neat(base.first) && pay === three());
  $('unit').textContent = `Each bill is ${money(unit)}`;
}

function meter(month) {
  const done = month >= now.months;
  const i = Math.min(now.months, Math.floor(month)) - 1;
  $('tag0').textContent = money(done ? card.debt : now.principals[i] ?? 0);
  $('tag1').textContent = money(done ? now.cost : now.costs[i] ?? 0);
  const m = done ? now.months : Math.floor(month), y = Math.floor(m / 12);
  $('big').textContent = y || m;
  $('bigUnit').textContent = y ? (y === 1 ? 'year' : 'years') : m === 1 ? 'month' : 'months';
}

function labels() {
  if (!stage) return;
  const feet = stage.feet();
  feet.forEach(([x, y], k) => { $('foot' + k).style.transform = `translate(calc(${x}px - 50%), ${Math.min(y + 6, sceneHeight - 58)}px)`; });
  $('years').style.transform = `translateX(calc(${feet[0][0]}px - 50%))`; // above the short pile, where there is room
}

/** The years go by, and each bill falls in the month you'd pay it. */
function play() {
  compute(); words();
  const [a, b] = counts(now);
  length = reduced ? 0 : Math.min(9, 3 + now.months * 0.045);
  clock = 0; playing = true;
  if (stage) {
    stage.setup(money(unit), counts(base));
    const month = (series, value) => { let lo = 0, hi = series.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (series[mid] < value) lo = mid + 1; else hi = mid; } return lo + 1 - (series[lo] - value) / Math.max(1e-9, series[lo] - (series[lo - 1] ?? 0)); };
    stage.rain([a, b], (k, i) => (month(k ? now.costs : now.principals, Math.min((i + 0.5) * unit, k ? now.cost : card.debt)) / now.months) * length - 0.5);
    labels();
  }
}

function adjust(next) {
  pay = next;
  compute(); words(); meter(Infinity);
  playing = false;
  stage?.change(counts(now));
}

// ---------- Controls ----------
const number = (text) => Number(String(text).replace(/[^\d.]/g, '')) || 0;
function field(id, apply, show) {
  const input = $(id);
  input.value = show();
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  input.addEventListener('change', () => {
    apply(number(input.value));
    for (const f of fields) f();
    pay = null;
    play();
  });
  return () => { input.value = show(); };
}
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const plain = (n) => Math.round(n).toLocaleString('en-US');
const fields = [
  field('debt', (n) => { card.debt = clamp(Math.round(n), 50, 1000000); }, () => plain(card.debt)),
  field('rate', (n) => { card.rate = clamp(n, 0, 100); }, () => String(card.rate)),
  field('floor', (n) => { card.floor = clamp(Math.round(n), 1, 1000); }, () => plain(card.floor)),
];

$('payRange').addEventListener('input', (e) => adjust(fromSlider(Number(e.target.value))));
$('onlyMin').onclick = () => adjust(null);
$('same').onclick = () => adjust(neat(base.first));
$('three').onclick = () => adjust(three());
$('replay').onclick = play;

// ---------- Shareable image ----------
let file = null;
async function picture() {
  const secret = !$('showMoney').checked, W = 1080, H = 1350;
  const c = $('preview'), g = c.getContext('2d');
  c.width = W; c.height = H;
  g.fillStyle = '#b3005c'; g.fillRect(0, 0, W, H);
  const y = Math.floor(now.months / 12);
  const shot = stage?.photo(W, 850, secret), [left, right] = shot ? shot.feet.map((f) => f[0]) : [W * 0.27, W * 0.73];
  g.textAlign = 'center'; g.fillStyle = '#210016';
  g.font = '800 250px Bricolage, sans-serif';
  g.fillText(String(y || now.months), left, 560, 420);
  g.font = '800 70px Bricolage, sans-serif';
  g.fillText(y ? (y === 1 ? 'year' : 'years') : now.months === 1 ? 'month' : 'months', left, 640);
  if (shot) g.drawImage(shot.image, 0, 330);
  g.fillStyle = '#fff'; g.textAlign = 'left';
  g.font = '700 38px Bricolage, sans-serif';
  g.fillText(pay == null ? 'Paying only the minimum on my card' : `Paying ${secret ? 'the same amount' : money(pay)} every month`, 64, 92, 950);
  g.font = '800 82px Bricolage, sans-serif';
  const per = Math.round(now.paid / card.debt * 100);
  g.fillText(secret ? 'For every $100 I spent' : `I owe ${money(card.debt)}`, 60, 190, 960);
  g.fillText(secret ? `I pay back ${money(per)}` : `and I’ll pay ${money(now.paid)}`, 60, 282, 960);
  g.font = '700 34px Bricolage, sans-serif'; g.textAlign = 'center';
  const mid = (left + right) / 2;
  g.textAlign = 'right'; g.fillText('What I spent', mid - 22, 1200);
  g.textAlign = 'left'; g.fillStyle = '#4fe0a0'; g.fillText('Interest', mid + 22, 1200);
  g.fillStyle = '#210016'; g.fillRect(0, 1240, W, 110);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(`Done in ${span(now.months)}`, 64, 1307);
  g.textAlign = 'right'; g.fillText('Just the Minimum', W - 64, 1307);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  file = new File([blob], 'just-the-minimum.png', { type: 'image/png' });
  $('send').hidden = !navigator.canShare?.({ files: [file] });
}
$('share').onclick = async () => {
  if (playing) { adjust(pay); for (let i = 0; i < 60; i++) stage?.tick(0.05); }
  $('sheet').showModal();
  await picture();
};
$('showMoney').onchange = picture;
$('save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('send').onclick = () => navigator.share({ files: [file] }).catch(() => {});
$('close').onclick = () => $('sheet').close();

// ---------- Loop ----------
const fit = () => { const r = $('scene').getBoundingClientRect(); sceneHeight = r.height; stage?.resize(Math.round(r.width), Math.round(r.height)); labels(); };
new ResizeObserver(fit).observe($('scene'));
if (!reduced) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') stage?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); });

function advance(dt) {
  if (playing) {
    clock += dt;
    meter(length ? Math.max(0, clock / length) * now.months : Infinity);
    if (clock >= length) { playing = false; meter(Infinity); }
  }
  if (stage?.tick(dt)) labels();
}
fit(); play();
if (new URLSearchParams(location.search).has('manual')) window.advance = advance;
else {
  let before = performance.now();
  requestAnimationFrame(function loop(t) { advance(Math.min(0.05, (t - before) / 1000)); before = t; requestAnimationFrame(loop); });
}
})();
