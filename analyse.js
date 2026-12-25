"use strict";
/* Analyse-Dashboard. Nutzt die Helfer und Daten aus index.html (S, all, h, sv, fmt, nf ...). */

const AN = { fx: null, fy: null, flag: 0, range: 90, line: 'glueck', ex: null, demo: false };
const RANGES = [[7, '7 Tage'], [30, '30 Tage'], [90, '90 Tage'], [365, 'Jahr'], [0, 'Alles']];
const AGROUPS = [
  ['Arbeit & Lernen', ['homeoffice', 'office', 'arbeit', 'uni', 'lernen', 'it'], 'var(--c1)'],
  ['Bewegung', ['kraft', 'kardio', 'spiel', 'dehnen', 'draussen'], 'var(--c2)'],
  ['Sozial', ['beziehung', 'partner', 'freunde', 'gespraeche'], 'var(--c3)'],
  ['Erholung & Kreativ', ['meditation', 'lesen', 'zocken', 'zocken_komp', 'zocken_ent', 'kreativ', 'gedanken', 'urlaub'], 'var(--c4)'],
  ['Haushalt', ['haushalt'], 'var(--c5)']
];
const MUSCLES = ['Brust', 'Rücken', 'Schultern', 'Arme', 'Beine', 'Rumpf', 'Ganzkörper'];
const OUTCOMES = ['schlaf', 'energie', 'glueck', 'ruhe', 'stress', 'sinn', 'erfolg', 'gesund', 'sex_gefuehl', 'produktiv_h'];
const ABBR = { schlaf: 'Schlaf', energie: 'Energ.', essen: 'Essen', glueck: 'Glück', ruhe: 'Ruhe', stress: 'Stress', sinn: 'Sinn', erfolg: 'Erfolg', short: 'Short', long: 'Long', lernen: 'Lernen', produktiv_h: 'Prod.', lernen_h: 'Lernen', sport_h: 'Sport', zocken_h: 'Zocken', short_h: 'Short', long_h: 'Long', schlafdauer: 'Dauer', bett: 'Bett', aufstehen: 'Aufst.', gesund: 'Gesund.', sex_zeit: 'Sex-Zeit', sex_gefuehl: 'Sex-Gef.', produktiv: 'Prod.', sport: 'Sport', zocken: 'Zocken', kr_musik: 'Musik', kr_schreiben: 'Schreib.', kr_malen: 'Malen', kr_dnd: 'DnD', kr_prog: 'Progr.', kr_gesamt: 'Kreativ' };
const HOURS = ['produktiv_h', 'lernen_h', 'sport_h', 'zocken_h', 'short_h', 'long_h', 'schlafdauer', 'sex_zeit', 'kr_gesamt', 'kr_musik', 'kr_schreiben', 'kr_malen', 'kr_dnd', 'kr_prog'];
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/* ---------- Statistik ---------- */
const f1 = v => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
const f0 = v => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v);
const f2 = v => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sdev = (a, m = mean(a)) => a.length > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) : 0;
function lgamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t);
  let s = 1.000000000190015; for (let j = 0; j < 6; j++) s += c[j] / ++y;
  return -t + Math.log(2.5066282746310005 * s / x);
}
function betacf(a, b, x) {
  const FP = 1e-300; let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < FP) d = FP; d = 1 / d; let hh = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FP) d = FP; c = 1 + aa / c; if (Math.abs(c) < FP) c = FP; d = 1 / d; hh *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FP) d = FP; c = 1 + aa / c; if (Math.abs(c) < FP) c = FP; d = 1 / d;
    const del = d * c; hh *= del; if (Math.abs(del - 1) < 3e-12) break;
  }
  return hh;
}
function ibeta(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
function pearson(xs, ys) {
  const n = xs.length, mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  if (!sxx || !syy) return null;
  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))), df = n - 2;
  const t = r * Math.sqrt(df / Math.max(1e-12, 1 - r * r));
  return { r, n, p: Math.abs(r) >= 1 ? 0 : ibeta(df / (df + t * t), df / 2, 0.5) };
}
function welch(a, b) {
  const ma = mean(a), mb = mean(b), va = sdev(a, ma) ** 2, vb = sdev(b, mb) ** 2, se2 = va / a.length + vb / b.length;
  if (!se2) return null;
  const t = (ma - mb) / Math.sqrt(se2);
  const df = se2 ** 2 / ((va / a.length) ** 2 / (a.length - 1) + (vb / b.length) ** 2 / (b.length - 1));
  const sp = Math.sqrt(((a.length - 1) * va + (b.length - 1) * vb) / (a.length + b.length - 2));
  return { p: ibeta(df / (df + t * t), df / 2, 0.5), d: sp ? (ma - mb) / sp : 0, ma, mb };
}

/* ---------- Daten ---------- */
let DM = new Map(), WK = new Set();
function buildDM() {
  DM = new Map();
  all('diary').forEach(e => {
    const sl = Object.assign({}, e.sliders); if (e.mood && sl.glueck == null) sl.glueck = e.mood * 2;
    const acts = e.acts || {}, ds = derivedSleep(sl); if (ds != null) sl.schlafdauer = ds;
    const kc = derivedCreative(sl); if (kc != null) sl.kr_gesamt = kc;
    DM.set(e.date, { acts, sl, fill: Object.keys(acts).length > 0 || Object.keys(sl).length > 0 });
  });
  WK = new Set(all('workout').map(w => w.date));
}
const filled = d => !!DM.get(d)?.fill;
const sval = (d, k) => DM.get(d)?.sl[k] ?? null;
function wbIndex(d) {
  const e = DM.get(d); if (!e) return null;
  const v = [e.sl.glueck, e.sl.sinn, e.sl.erfolg, e.sl.energie, e.sl.stress != null ? 10 - e.sl.stress : null].filter(x => x != null);
  return v.length >= 3 ? mean(v) : null;
}
const getter = k => k === 'index' ? wbIndex : d => sval(d, k);
function avgOver(days, k) { const g = getter(k), v = days.map(g).filter(x => x != null); return v.length ? { m: mean(v), n: v.length } : null; }
const SLIDERS = () => SLIDER_GROUPS.flatMap(g => g[1]);
const wdIdx = d => (parse(d).getDay() + 6) % 7;
const metaOf = k => k === 'index' ? { min: 0, max: 10, step: 1, def: 5, fmt: v => f1(v) } : sliderMeta(k);
const fS = (k, v) => SLIDER_OPTS[k] ? SLIDER_OPTS[k].fmt(v) : f1(v);
const nrm = (k, v) => { const m = metaOf(k); return (v - m.min) / (m.max - m.min) * 10; };
function diffTxt(k, d) { const a = Math.abs(d); return HOURS.includes(k) ? f1(a) + ' h' : (k === 'bett' || k === 'aufstehen') ? Math.round(a) + ' Min' : f1(a); }

function rangeInfo() {
  const t = today(); let start;
  if (AN.range > 0) start = addDays(t, -(AN.range - 1));
  else {
    const ds = [...all('diary'), ...all('workout'), ...all('hlog'), ...all('mval')].map(x => x.date).sort();
    start = ds[0] || addDays(t, -29); if (start > addDays(t, -6)) start = addDays(t, -6);
  }
  const days = []; for (let d = start; d <= t; d = addDays(d, 1)) days.push(d);
  const n = days.length, ps = addDays(start, -n), prev = [];
  for (let i = 0; i < n; i++) prev.push(addDays(ps, i));
  return { days, prev, start, end: t, n };
}
function runs(set) {
  const t = today(); let d = set.has(t) ? t : addDays(t, -1), cur = 0;
  while (set.has(d)) { cur++; d = addDays(d, -1); }
  const sorted = [...set].sort(); let best = 0, run = 0, prevD = null;
  sorted.forEach(x => { run = prevD && addDays(prevD, 1) === x ? run + 1 : 1; best = Math.max(best, run); prevD = x; });
  return { cur, best };
}
function weeksOf(info) {
  const ws = []; for (let w = mondayOf(info.start); w <= info.end; w = addDays(w, 7)) ws.push(w);
  return ws.length > 26 ? ws.slice(-26) : ws;
}
const wkLabel = w => fmt(w, { day: 'numeric', month: 'numeric' });

/* ---------- Diagramme ---------- */
function niceMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); for (const x of [1, 2, 2.5, 5, 10]) if (v <= x * p) return x * p; return 10 * p; }
function text(attrs, str) { const t = sv('text', attrs); t.textContent = str; return t; }

function lineChart(o) {
  const W = 720, H = o.h || 240, m = { l: 48, r: 16, t: 14, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.dates.length;
  const all_ = o.series.flatMap(s => s.vals).filter(v => v != null);
  if (!all_.length) return h('p', { class: 'empty' }, o.empty || 'Im Zeitraum sind keine Werte erfasst.');
  let lo = o.ymin, hi = o.ymax;
  if (lo == null) { lo = Math.min(...all_); hi = Math.max(...all_); if (lo === hi) { lo -= 1; hi += 1; } const pd = (hi - lo) * 0.12; lo -= pd; hi += pd; }
  const X = i => m.l + (n <= 1 ? iw / 2 : i * iw / (n - 1)), Y = v => m.t + ih - (v - lo) / (hi - lo) * ih;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': o.label || 'Diagramm' });
  if (o.band) svg.append(sv('rect', { class: 'band', x: m.l, width: iw, y: Y(o.band[1]), height: Math.max(0, Y(o.band[0]) - Y(o.band[1])) }));
  const ticks = o.ticks || [0, 1, 2, 3].map(k => lo + (hi - lo) * k / 3);
  ticks.forEach(v => { const y = Y(v); svg.append(sv('line', { class: 'gl', x1: m.l, x2: W - m.r, y1: y, y2: y })); svg.append(text({ class: 'ax', x: m.l - 6, y: y + 4, 'text-anchor': 'end' }, (o.yfmt || (q => f1(q).replace(/,0$/, '')))(v))); });
  [...new Set([0, Math.floor((n - 1) / 2), n - 1])].forEach((i, k, arr) => svg.append(text({ class: 'ax', x: X(i), y: H - 8, 'text-anchor': k === 0 ? 'start' : k === arr.length - 1 ? 'end' : 'middle' }, fmt(o.dates[i], { day: 'numeric', month: 'short' }))));
  const win = o.win || 7;
  o.series.forEach(s => {
    if (s.kind === 'dots') s.vals.forEach((v, i) => { if (v != null) svg.append(sv('circle', { class: 'dt', cx: X(i), cy: Y(v), r: 3 })); });
    else if (s.kind === 'pr') s.vals.forEach((v, i) => { if (v != null) svg.append(sv('circle', { class: 'prpt', cx: X(i), cy: Y(v), r: 5 })); });
    else if (s.kind === 'line') {
      const pts = s.vals.map((v, i) => v == null ? null : X(i).toFixed(1) + ',' + Y(v).toFixed(1)).filter(Boolean);
      if (pts.length > 1) svg.append(sv('polyline', { class: 'ln2', points: pts.join(' ') }));
      s.vals.forEach((v, i) => { if (v != null) svg.append(sv('circle', { class: 'dt solid', cx: X(i), cy: Y(v), r: 3 })); });
    } else if (s.kind === 'avg') {
      let seg = [];
      const flush = () => { if (seg.length > 1) svg.append(sv('polyline', { class: 'ln2', points: seg.join(' ') })); seg = []; };
      s.vals.forEach((_, i) => {
        const w = s.vals.slice(Math.max(0, i - win + 1), i + 1).filter(x => x != null);
        if (w.length) seg.push(X(i).toFixed(1) + ',' + Y(mean(w)).toFixed(1)); else flush();
      });
      flush();
    }
  });
  const mk = sv('line', { class: 'mk', y1: m.t, y2: m.t + ih, x1: 0, x2: 0, visibility: 'hidden' });
  svg.append(mk);
  const rd = h('div', { class: 'readout', role: 'status' }, 'Tippe ins Diagramm, um Werte zu sehen.');
  function at(ev) {
    const r = svg.getBoundingClientRect(), xv = (ev.clientX - r.left) / r.width * W;
    let i = n <= 1 ? 0 : Math.round((xv - m.l) / iw * (n - 1)); i = Math.max(0, Math.min(n - 1, i));
    mk.setAttribute('x1', X(i)); mk.setAttribute('x2', X(i)); mk.setAttribute('visibility', 'visible'); rd.textContent = o.read(i);
  }
  svg.addEventListener('pointerdown', at);
  svg.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') at(e); });
  return h('div', null, svg, rd);
}

function stackChart(o) {
  const W = o.W || 720, H = 230, m = { l: 48, r: 12, t: 14, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.labels.length;
  const tot = o.labels.map((_, i) => o.series.reduce((s, x) => s + (x.vals[i] || 0), 0));
  const mx = niceMax(Math.max(...tot, 0));
  const Y = v => m.t + ih - v / mx * ih, bw = Math.min(56, iw / n * 0.62);
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': o.label });
  [0, 0.5, 1].forEach(f => { const y = Y(mx * f); svg.append(sv('line', { class: 'gl', x1: m.l, x2: W - m.r, y1: y, y2: y })); svg.append(text({ class: 'ax', x: m.l - 6, y: y + 4, 'text-anchor': 'end' }, o.yfmt(mx * f))); });
  const step = Math.ceil(n / 8);
  o.labels.forEach((lb, i) => {
    const cx = m.l + (i + 0.5) * iw / n; let acc = 0;
    o.series.forEach(s => { const v = s.vals[i] || 0; if (v > 0) { svg.append(sv('rect', { x: cx - bw / 2, y: Y(acc + v), width: bw, height: Math.max(1, Y(acc) - Y(acc + v)), rx: 2, style: 'fill:' + s.color })); } acc += v; });
    if (i % step === 0) svg.append(text({ class: 'ax', x: cx, y: H - 8, 'text-anchor': 'middle' }, lb));
  });
  const rd = h('div', { class: 'readout', role: 'status' }, 'Tippe auf einen Balken für Details.');
  svg.addEventListener('pointerdown', ev => {
    const r = svg.getBoundingClientRect(), xv = (ev.clientX - r.left) / r.width * W;
    const i = Math.max(0, Math.min(n - 1, Math.floor((xv - m.l) / iw * n))); rd.textContent = o.read(i);
  });
  return h('div', null, svg, rd);
}

function hbars(items, max, unitFmt) {
  return h('div', { class: 'hbs' }, items.map(it => h('div', { class: 'hb' },
    h('span', { class: 'hl' }, it.label),
    h('span', { class: 'ht' }, h('i', { style: `width:${Math.max(0, Math.min(100, it.value / max * 100))}%;${it.color ? 'background:' + it.color : ''}` })),
    h('span', { class: 'hv num' }, it.text ?? (unitFmt ? unitFmt(it.value) : String(it.value))))));
}
function legend(items) { return h('div', { class: 'legend' }, items.map(([n, c]) => h('span', null, h('i', { style: 'background:' + c }), n))); }
function sec(id, title, sub, ...kids) {
  return h('section', { id: 'an-' + id, class: 'ansec' }, h('div', { class: 'anhead' }, h('h2', null, title), sub ? h('p', { class: 'muted small' }, sub) : null), ...kids);
}
const note = t => h('p', { class: 'note' }, t);
function heat(rowLabels, colLabels, get, o) {
  const rows = rowLabels.map(([k, l]) => h('tr', null, h('th', { scope: 'row' }, l), colLabels.map((c, j) => {
    const v = get(k, j);
    if (v == null) return h('td', { class: 'hn' }, '');
    const [a, col] = o.color(v);
    return h('td', { style: `background:color-mix(in srgb, ${col} ${a}%, transparent)`, title: o.title ? o.title(k, j, v) : null }, o.fmt(v));
  })));
  return h('div', { class: 'scroll' }, h('table', { class: 'heat' }, h('thead', null, h('tr', null, h('th'), colLabels.map(c => h('th', { scope: 'col' }, c)))), h('tbody', null, rows)));
}

/* ---------- Zusammenhänge ---------- */
function anVars() {
  const V = [];
  SLIDERS().forEach(([k, l]) => V.push({ id: 's:' + k, k, label: ACTS.some(x => x[1] === l) ? l + ' (Regler)' : KR_KEYS.includes(k) ? l + ' (Zeit)' : l, kind: 'num', cat: 'slider', get: d => sval(d, k) }));
  ACTS.concat(LEGACY_ACTS).forEach(([k, l]) => V.push({ id: 'a:' + k, k, label: l, kind: 'bin', cat: 'act', get: d => filled(d) ? (k in DM.get(d).acts ? 1 : 0) : null }));
  SYMPTOMS.forEach(([k, l]) => V.push({ id: 'y:' + k, k, label: l, kind: 'bin', cat: 'symp', get: d => filled(d) ? (k in DM.get(d).acts ? 1 : 0) : null }));
  V.push({ id: 'g:gym', k: 'gym', label: 'Training', kind: 'bin', cat: 'gym', get: d => filled(d) ? (WK.has(d) ? 1 : 0) : null });
  all('metric').forEach(m => V.push({ id: 'm:' + m.id, k: m.id, label: m.name, kind: 'num', cat: 'metric', get: d => S['v_' + m.id + '_' + d]?.value ?? null }));
  return V;
}
function computeCorr(info) {
  const days = info.days, V = anVars(), outs = V.filter(v => v.cat === 'slider' && OUTCOMES.includes(v.k)), res = [];
  for (const lag of [0, 1]) for (const p of V) for (const o of outs) {
    if (p.id === o.id) continue;
    if (lag === 0 && p.cat === 'slider' && OUTCOMES.includes(p.k)) continue;
    const xs = [], ys = [];
    for (let i = 0; i < days.length; i++) {
      const dy = lag ? days[i + 1] : days[i]; if (!dy) continue;
      const x = p.get(days[i]), y = o.get(dy); if (x != null && y != null) { xs.push(x); ys.push(y); }
    }
    if (xs.length < 20) continue;
    if (p.kind === 'bin') {
      const a = ys.filter((_, i) => xs[i] === 1), b = ys.filter((_, i) => xs[i] === 0);
      if (a.length < 5 || b.length < 5) continue;
      const w = welch(a, b); if (!w) continue;
      res.push({ p, o, lag, type: 'bin', n: xs.length, pv: w.p, d: w.d, m1: w.ma, m0: w.mb, n1: a.length, n0: b.length });
    } else {
      const c = pearson(xs, ys); if (!c) continue;
      res.push({ p, o, lag, type: 'num', n: xs.length, pv: c.p, r: c.r, xs, ys });
    }
  }
  const sorted = res.slice().sort((a, b) => a.pv - b.pv), m = sorted.length;
  let minq = 1; for (let i = m - 1; i >= 0; i--) { minq = Math.min(minq, sorted[i].pv * m / (i + 1)); sorted[i].q = minq; }
  const shown = sorted.filter(r => r.pv < 0.05 && (r.type === 'bin' ? Math.abs(r.d) >= 0.5 : Math.abs(r.r) >= 0.3)).slice(0, 12);
  return { tested: m, shown, filledDays: days.filter(filled).length };
}
function corrText(r) {
  const ol = r.o.label, pl = r.p.label;
  if (r.type === 'bin') {
    const diff = r.m1 - r.m0, pred = r.p.cat === 'gym' ? 'Training' : '„' + pl + '“';
    return (r.lag ? 'Am Tag nach ' : 'An Tagen mit ') + pred + ' ist ' + ol + ' im Schnitt ' + f1(Math.abs(diff)) + (HOURS.includes(r.o.k) ? ' Stunden ' : ' Punkte ') + (diff > 0 ? 'höher' : 'niedriger') + '.';
  }
  return 'Je höher ' + pl + (r.lag ? ' am Vortag' : '') + ', desto ' + (r.r > 0 ? 'höher' : 'niedriger') + ' ' + ol + (r.lag ? ' am Folgetag' : '') + '.';
}
function miniVis(r) {
  if (r.type === 'bin') return h('div', { class: 'mini' }, hbars([{ label: 'mit', value: r.m1, text: f1(r.m1) + ' · ' + r.n1 + ' T.' }, { label: 'ohne', value: r.m0, text: f1(r.m0) + ' · ' + r.n0 + ' T.' }], 10));
  const W = 180, H = 90, p = 8, xs = r.xs, mnx = Math.min(...xs), mxx = Math.max(...xs), rx = mxx - mnx || 1;
  const X = v => p + (v - mnx) / rx * (W - 2 * p), Y = v => H - p - v / 10 * (H - 2 * p);
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'miniscatter', 'aria-hidden': 'true' });
  svg.append(sv('rect', { x: 0, y: 0, width: W, height: H, class: 'sbg', rx: 6 }));
  xs.forEach((x, i) => svg.append(sv('circle', { class: 'dt', cx: X(x), cy: Y(r.ys[i]), r: 3 })));
  const mx = mean(xs), my = mean(r.ys); let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (r.ys[i] - my); sxx += (x - mx) ** 2; });
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  svg.append(sv('line', { class: 'ln2', x1: X(mnx), y1: Y(a + b * mnx), x2: X(mxx), y2: Y(a + b * mxx) }));
  return h('div', { class: 'mini' }, svg);
}
function secCorr(info, corr) {
  const items = corr.shown.map(r => h('div', { class: 'corr' },
    h('div', null,
      h('p', { class: 'ctext' }, corrText(r)),
      h('p', { class: 'cmeta' }, h('span', { class: 'badge ' + (r.q < 0.1 ? 'strong' : '') }, r.q < 0.1 ? 'belastbar' : 'Hinweis'),
        (r.type === 'bin' ? 'Effektstärke d = ' + f2(Math.abs(r.d)) : 'r = ' + f2(r.r)) + ' · ' + r.n + ' Tage · p = ' + (r.pv < 0.001 ? '< 0,001' : f2(r.pv)))),
    miniVis(r)));
  const body = corr.filledDays < 20
    ? note('Noch zu wenig Daten: Befinden oder Aktivitäten sind an ' + corr.filledDays + ' von ' + info.n + ' Tagen erfasst. Ab etwa 20 erfassten Tagen im gewählten Zeitraum werden Zusammenhänge berechnet. Wähle bei Bedarf einen längeren Zeitraum.')
    : items.length ? h('div', { class: 'card' }, items)
    : note('Keine auffälligen Zusammenhänge gefunden (' + corr.tested + ' Kombinationen geprüft). Das kann auch heißen, dass es sie nicht gibt oder dass die Datenmenge noch zu klein ist.');
  const hm = [];
  if (corr.filledDays >= 10) {
    const sl = SLIDERS();
    hm.push(h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Regler untereinander'),
      heat(sl.map(([k, l]) => [k, l]), sl.map(([k]) => ABBR[k]), (k, j) => {
        const k2 = sl[j][0]; if (k === k2) return 1;
        const xs = [], ys = []; info.days.forEach(d => { const a = sval(d, k), b = sval(d, k2); if (a != null && b != null) { xs.push(a); ys.push(b); } });
        if (xs.length < 10) return null; const c = pearson(xs, ys); return c ? c.r : null;
      }, { fmt: v => f2(v).replace('0,', ',').replace('1,00', '1'), color: v => [Math.round(8 + 55 * Math.abs(v)), v >= 0 ? 'var(--accent)' : 'var(--warn)'], title: (k, j, v) => 'r = ' + f2(v) }),
      h('p', { class: 'hint' }, 'Farbe: Türkis bedeutet gleichläufig, Rot gegenläufig. Je kräftiger, desto stärker. Ab 10 gemeinsamen Tagen.')));
  }
  return sec('korr', 'Zusammenhänge', 'Was hängt in deinen Daten miteinander zusammen?',
    body,
    note('Das sind Zusammenhänge, keine Ursachen. „belastbar“ heißt: Der Befund besteht auch nach Korrektur für viele gleichzeitige Vergleiche (FDR 10 %). „Hinweis“ ist auffällig, aber vorläufig. Geprüft: ' + corr.tested + ' Kombinationen, gleicher Tag und Folgetag.'),
    freeCompare(info),
    ...hm);
}


/* ---------- Freier Vergleich ---------- */
function freeCompare(info) {
  const V = anVars(); V.push({ id: 'i:index', k: 'index', label: 'Wohlbefinden (Index)', kind: 'num', cat: 'index', get: wbIndex });
  const byId = id => V.find(v => v.id === id);
  if (!byId(AN.fx)) AN.fx = byId('s:schlafdauer') ? 's:schlafdauer' : V[0].id;
  if (!byId(AN.fy)) AN.fy = byId('s:energie') ? 's:energie' : V[1].id;
  if (AN.flag == null) AN.flag = 0;
  const CATS = [['slider', 'Regler'], ['index', 'Index'], ['act', 'Aktivitäten'], ['symp', 'Beschwerden'], ['gym', 'Training'], ['metric', 'Tracker']];
  const mkSel = (key, lbl) => {
    const sel = h('select', { id: 'fc-' + key, 'aria-label': lbl }, CATS.map(([c, cl]) => { const items = V.filter(v => v.cat === c); return items.length ? h('optgroup', { label: cl }, items.map(v => h('option', { value: v.id }, v.label))) : null; }));
    sel.value = AN[key]; sel.addEventListener('change', () => { AN[key] = sel.value; paint(); });
    return h('label', { class: 'fcsel' }, h('span', null, lbl), sel);
  };
  const lagSel = h('select', { id: 'fc-lag', 'aria-label': 'Zeitversatz' }, h('option', { value: '0' }, 'am selben Tag'), h('option', { value: '1' }, 'am Folgetag (Wert 1 wirkt auf Tag danach)'));
  lagSel.value = String(AN.flag); lagSel.addEventListener('change', () => { AN.flag = Number(lagSel.value); paint(); });
  const out = h('div', { 'aria-live': 'polite' });
  function paint() { withData(paint0); }
  function paint0() {
    const px = byId(AN.fx), py = byId(AN.fy), lag = AN.flag, xs = [], ys = [];
    for (let i = 0; i < info.days.length; i++) {
      const dy = info.days[i + lag]; if (!dy) continue;
      const x = px.get(info.days[i]), y = py.get(dy); if (x != null && y != null) { xs.push(x); ys.push(y); }
    }
    const kids = [];
    const lagTxt = lag ? ' (Wert 1 vom Vortag)' : '';
    if (px.id === py.id && !lag) kids.push(h('p', { class: 'empty' }, 'Wähle zwei verschiedene Werte.'));
    else if (xs.length < 8) kids.push(h('p', { class: 'empty' }, 'Zu wenig gemeinsame Tage (' + xs.length + '). Mindestens 8 nötig. Wähle einen längeren Zeitraum oder andere Werte.'));
    else if (px.kind === 'num' && py.kind === 'num') {
      const c = pearson(xs, ys);
      const W = 440, H = 320, m = { l: 56, r: 12, t: 12, b: 40 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const pad = (a, b) => { const d = (b - a) || 1; return [a - d * 0.06, b + d * 0.06]; };
      const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)), [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
      const X = v => m.l + (v - x0) / (x1 - x0) * iw, Y = v => m.t + ih - (v - y0) / (y1 - y0) * ih;
      const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Streudiagramm ' + px.label + ' gegen ' + py.label });
      svg.append(sv('rect', { x: m.l, y: m.t, width: iw, height: ih, class: 'sbg' }));
      const jx = metaStep(px), jy = metaStep(py);
      xs.forEach((x, i) => svg.append(sv('circle', { class: 'fcdot', cx: X(x + jx * ((i * 7 % 11) - 5) / 5 * 0.3), cy: Y(ys[i] + jy * ((i * 5 % 13) - 6) / 6 * 0.3), r: 4.5 })));
      if (c) {
        const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
        const b = sxy / sxx, a = my - b * mx, xa = Math.min(...xs), xb = Math.max(...xs);
        svg.append(sv('line', { class: 'avgm', x1: X(xa), y1: Y(a + b * xa), x2: X(xb), y2: Y(a + b * xb), 'stroke-width': 2.5 }));
      }
      [[x0 + (x1 - x0) * 0.06 / 1.12, 'start'], [x1 - (x1 - x0) * 0.06 / 1.12, 'end']].forEach(([v, an]) => svg.append(text({ class: 'ax', x: X(v), y: H - 22, 'text-anchor': an, style: 'fill:var(--fc1)' }, fS(px.k, v))));
      svg.append(text({ class: 'ax', style: 'fill:var(--fc1);font-weight:600', x: m.l + iw / 2, y: H - 4, 'text-anchor': 'middle' }, 'Wert 1: ' + px.label + lagTxt + '  →'));
      svg.append(text({ class: 'ax', style: 'fill:var(--fc2);font-weight:600', x: 12, y: m.t + ih / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${m.t + ih / 2})` }, 'Wert 2: ' + py.label + '  →'));
      [[y0 + (y1 - y0) * 0.06 / 1.12], [y1 - (y1 - y0) * 0.06 / 1.12]].forEach(([v]) => svg.append(text({ class: 'ax', x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end', style: 'fill:var(--fc2)' }, fS(py.k, v))));
      kids.push(svg);
      kids.push(h('p', { class: 'ctext', style: 'margin:10px 0 4px' }, c ? (Math.abs(c.r) < 0.1 ? 'Kein erkennbarer Zusammenhang' : (Math.abs(c.r) < 0.3 ? 'Schwacher' : Math.abs(c.r) < 0.5 ? 'Mäßiger' : 'Deutlicher') + (c.r > 0 ? ' gleichläufiger' : ' gegenläufiger') + ' Zusammenhang') : 'Keine Streuung in den Werten'));
      if (c) kids.push(h('p', { class: 'cmeta' }, 'r = ' + f2(c.r) + ' · ' + xs.length + ' Tage · p = ' + (c.p < 0.001 ? '< 0,001' : f2(c.p))));
    } else {
      const binX = px.kind === 'bin', g = binX ? xs : ys, v = binX ? ys : xs, vv = binX ? py : px, gv = binX ? px : py;
      if (px.kind === 'bin' && py.kind === 'bin') {
        const cnt = [[0, 0], [0, 0]]; xs.forEach((x, i) => cnt[x][ys[i]]++);
        const rate = r => (cnt[r][0] + cnt[r][1]) ? cnt[r][1] / (cnt[r][0] + cnt[r][1]) * 100 : 0;
        kids.push(hbars([{ color: 'var(--c1)', label: 'mit „' + px.label + '“', value: rate(1), text: Math.round(rate(1)) + ' % (' + (cnt[1][0] + cnt[1][1]) + ' Tage)' }, { color: 'var(--c2)', label: 'ohne', value: rate(0), text: Math.round(rate(0)) + ' % (' + (cnt[0][0] + cnt[0][1]) + ' Tage)' }], 100));
        kids.push(h('p', { class: 'ctext', style: 'margin:10px 0 4px' }, 'Anteil der Tage mit „' + py.label + '“' + (lag ? ' am Folgetag' : '') + '.'));
      } else {
        const a = v.filter((_, i) => g[i] === 1), b = v.filter((_, i) => g[i] === 0), w = a.length >= 3 && b.length >= 3 ? welch(a, b) : null;
        const mx = Math.max(mean(a) || 0, mean(b) || 0, 1e-9) * 1.1;
        kids.push(hbars([{ color: 'var(--c1)', label: 'mit „' + gv.label + '“', value: mean(a) || 0, text: (a.length ? fS(vv.k, mean(a)) : '–') + ' (' + a.length + ' Tage)' }, { color: 'var(--c2)', label: 'ohne', value: mean(b) || 0, text: (b.length ? fS(vv.k, mean(b)) : '–') + ' (' + b.length + ' Tage)' }], mx));
        kids.push(h('p', { class: 'ctext', style: 'margin:10px 0 4px' }, 'Durchschnitt von ' + vv.label + ', ' + (binX ? 'je nachdem ob „' + gv.label + '“' + (lag ? ' am Vortag' : '') + ' vorkam.' : 'je nachdem ob „' + gv.label + '“' + (lag ? ' am Folgetag' : '') + ' vorkam.')));
        kids.push(h('p', { class: 'cmeta' }, w ? 'Effektstärke d = ' + f2(Math.abs(w.d)) + ' · p ' + (w.p < 0.001 ? '< 0,001' : '= ' + f2(w.p)) + ' · ' + xs.length + ' Tage' : 'Zu wenige Tage in einer der Gruppen für eine Prüfung (mind. 3 je Seite).'));
      }
    }

    if (xs.length >= 8) kids.unshift(h('div', { style: 'margin-bottom:18px' }, h('h3', { class: 'grp', style: 'margin:0 0 6px' }, 'Beide Werte im Verlauf'), pairLines(info, px, py)));
    kids.push(note('Einzelvergleich ohne Korrektur für Mehrfachvergleiche: Ein kleiner p-Wert ist hier nur ein Hinweis. Je mehr Paare du durchprobierst, desto eher findest du Zufallstreffer.'));
    out.replaceChildren(...kids);
  }
  paint();
  return h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Freier Vergleich'),
    h('p', { class: 'hint', style: 'margin:0 0 12px' }, 'Wähle zwei beliebige Werte und sieh dir an, wie sie im gewählten Zeitraum zusammenhängen.'),
    h('div', { class: 'fcgrid' }, mkSel('fx', 'Wert 1 (Einfluss)'), mkSel('fy', 'Wert 2 (Ergebnis)'), h('label', { class: 'fcsel' }, h('span', null, 'Zeitbezug'), lagSel)), out);
}

/* Zwei Werte in einer Grafik: eigene Skala je Wert (links Wert 1, rechts Wert 2), unterschiedliche Farben und Formen. */
function pairLines(info, px, py) {
  const W = 440, H = 260, m = { l: 52, r: 52, t: 10, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b, n = info.days.length;
  const X = i => m.l + (n > 1 ? i / (n - 1) * iw : iw / 2);
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Verlauf von ' + px.label + ' und ' + py.label + ' in einer Grafik' });
  svg.append(sv('rect', { x: m.l, y: m.t, width: iw, height: ih, class: 'sbg' }));
  const rad = n > 100 ? 2.6 : n > 45 ? 3.4 : 4.2;
  [[px, 'var(--fc1)', 'circle', 'start'], [py, 'var(--fc2)', 'diamond', 'end']].forEach(([v, col, shape, side]) => {
    const vals = info.days.map(d => v.get(d)), f = vals.filter(x => x != null); if (!f.length) return;
    const lo = Math.min(...f), hi = Math.max(...f), Y = x => m.t + ih - 6 - (hi === lo ? 0.5 : (x - lo) / (hi - lo)) * (ih - 12);
    let d = '', pen = false;
    vals.forEach((x, i) => { if (x == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1); pen = true; });
    svg.append(sv('path', { d, fill: 'none', stroke: col, 'stroke-width': 1.4, 'stroke-linejoin': 'round', opacity: 0.45 }));
    vals.forEach((x, i) => { if (x == null) return; const cx = X(i), cy = Y(x); svg.append(shape === 'circle' ? sv('circle', { cx, cy, r: rad, fill: col, stroke: 'var(--surface)', 'stroke-width': 0.8 }) : sv('rect', { x: cx - rad * 0.95, y: cy - rad * 0.95, width: rad * 1.9, height: rad * 1.9, fill: col, stroke: 'var(--surface)', 'stroke-width': 0.8, transform: `rotate(45 ${cx} ${cy})` })); });
    const ax = side === 'start' ? m.l - 6 : W - m.r + 6;
    svg.append(text({ class: 'ax', x: ax, y: m.t + 12, 'text-anchor': side === 'start' ? 'end' : 'start', style: 'fill:' + col + ';font-weight:600' }, fS(v.k, hi)));
    svg.append(text({ class: 'ax', x: ax, y: m.t + ih - 2, 'text-anchor': side === 'start' ? 'end' : 'start', style: 'fill:' + col + ';font-weight:600' }, fS(v.k, lo)));
  });
  [0, Math.floor((n - 1) / 2), n - 1].forEach((i, k) => svg.append(text({ class: 'ax', x: X(i), y: H - 6, 'text-anchor': k === 0 ? 'start' : k === 2 ? 'end' : 'middle' }, fmt(info.days[i], { day: 'numeric', month: 'short' }))));
  return h('div', null, svg, legend([['Wert 1: ' + px.label + ' (Skala links)', 'var(--fc1)'], ['Wert 2: ' + py.label + ' (Skala rechts)', 'var(--fc2)']]),
    h('p', { class: 'hint' }, 'Beide Werte liegen in einer Grafik, jeder mit eigener Skala (oben = höchster, unten = niedrigster Wert im Zeitraum). Blaue Kreise: Wert 1, orange Rauten: Wert 2.'));
}
const metaStep = v => v.cat === 'slider' ? (metaOf(v.k).step || 1) : 0;

/* ---------- Überblick ---------- */
function insights(info, corr) {
  const out = [], t = today();
  if (![0, 1, 2].some(i => filled(addDays(t, -i)))) out.push('In den letzten 3 Tagen hast du kein Befinden oder keine Aktivitäten erfasst.');
  if (info.n >= 21) {
    const last7 = info.days.slice(-7), shifts = [];
    SLIDERS().forEach(([k, l]) => { const a = avgOver(last7, k), b = avgOver(info.days, k); if (a && b && a.n >= 3 && b.n >= 10) shifts.push({ s: Math.abs(nrm(k, a.m) - nrm(k, b.m)), l, k, a: a.m, b: b.m }); });
    shifts.filter(x => x.s >= 1.2).sort((x, y) => y.s - x.s).slice(0, 2).forEach(x => out.push(x.l + ' liegt in den letzten 7 Tagen bei ' + fS(x.k, x.a) + ', ' + diffTxt(x.k, x.a - x.b) + ' ' + (x.a > x.b ? 'über' : 'unter') + ' deinem Schnitt von ' + fS(x.k, x.b) + '.'));
  }
  const ws = all('workout').sort(byDate);
  if (ws.length) { const dd = Math.round((parse(t) - parse(ws[0].date)) / 864e5); if (dd >= 7) out.push('Das letzte Training liegt ' + dd + ' Tage zurück.'); }
  const pr = exerciseStats().prs.filter(p => p.recent)[0];
  if (pr) out.push('Neuer Bestwert bei ' + pr.name + ': geschätzt ' + nf.format(Math.round(pr.e1 * 10) / 10) + ' kg für eine Wiederholung.');
  if (corr.shown[0]) out.push('Auffälligster Zusammenhang: ' + corrText(corr.shown[0]));
  return out.slice(0, 6);
}
function secOverview(info, corr) {
  const keys = [['glueck', 'Glücklich sein'], ['energie', 'Energie'], ['stress', 'Stress'], ['schlafdauer', 'Schlafdauer'], ['gesund', 'Gesundheitsgefühl'], ['kr_gesamt', 'Kreativzeit'], ['index', 'Wohlbefinden']];
  const tiles = keys.map(([k, l]) => {
    const a = avgOver(info.days, k), b = avgOver(info.prev, k); let dl = '';
    if (a && b) { const d = a.m - b.m; dl = Math.abs(d) < 0.05 ? 'unverändert zum Zeitraum davor' : (d > 0 ? '▲ +' : '▼ −') + diffTxt(k, d) + ' zum Zeitraum davor'; }
    return h('div', { class: 'card stat' }, h('b', { class: 'num' }, a ? fS(k, a.m) : '–'), h('span', null, l + (a ? ' · ' + a.n + ' Tage' : '')), dl ? h('span', { class: 'delta' }, dl) : null);
  });
  const diaryDays = info.days.filter(d => DM.has(d)).length, trainings = info.days.filter(d => WK.has(d)).length;
  const ins = insights(info, corr);
  return sec('ueberblick', 'Überblick', fmt(info.start, { day: 'numeric', month: 'long' }) + ' bis ' + fmt(info.end, { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + info.n + ' Tage',
    h('div', { class: 'stats5' }, tiles),
    h('div', { class: 'stats5', style: 'margin-top:12px' },
      h('div', { class: 'card stat' }, h('b', { class: 'num' }, Math.round(diaryDays / info.n * 100) + ' %'), h('span', null, 'Tagebuch erfasst · ' + diaryDays + ' von ' + info.n + ' Tagen')),
      h('div', { class: 'card stat' }, h('b', { class: 'num' }, String(trainings)), h('span', null, 'Trainingstage'))),
    h('div', { class: 'card', style: 'margin-top:12px' }, h('h2', null, 'Auffälligkeiten'),
      ins.length ? h('ul', { class: 'ins' }, ins.map(x => h('li', null, x))) : h('p', { class: 'empty', style: 'margin:0' }, 'Sobald genug Daten da sind, erscheinen hier automatisch erkannte Hinweise.')),
    note('Wohlbefinden ist der Mittelwert aus Glücklich sein, Sinn, Erfolgsgefühl, Energie und 10 minus Stress (mindestens 3 Werte). Das ist eine Orientierung und kein wissenschaftlich geprüfter Wert.'));
}

/* ---------- Befinden ---------- */
function circumplex(info) {
  const pts = info.days.map(d => {
    const g = sval(d, 'glueck'), a = [sval(d, 'energie'), sval(d, 'stress')].filter(x => x != null);
    return g != null && a.length ? { d, x: g, y: mean(a) } : null;
  }).filter(Boolean);
  if (pts.length < 3) return h('p', { class: 'empty' }, 'Dafür brauchst du mindestens 3 Tage mit Glücklich sein und Energie oder Stress.');
  const W = 420, H = 340, m = { l: 40, r: 12, t: 14, b: 36 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const X = v => m.l + v / 10 * iw, Y = v => m.t + ih - v / 10 * ih;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Streudiagramm Valenz gegen Aktivierung' });
  svg.append(sv('rect', { x: m.l, y: m.t, width: iw, height: ih, class: 'sbg' }));
  svg.append(sv('line', { class: 'gl dash', x1: X(5), x2: X(5), y1: m.t, y2: m.t + ih }));
  svg.append(sv('line', { class: 'gl dash', x1: m.l, x2: m.l + iw, y1: Y(5), y2: Y(5) }));
  [['angespannt', m.l + 6, m.t + 14, 'start'], ['aktiv & zufrieden', W - m.r - 6, m.t + 14, 'end'], ['erschöpft', m.l + 6, m.t + ih - 8, 'start'], ['ruhig & zufrieden', W - m.r - 6, m.t + ih - 8, 'end']]
    .forEach(([t, x, y, a]) => svg.append(text({ class: 'ax q', x, y, 'text-anchor': a }, t)));
  svg.append(text({ class: 'ax', x: m.l + iw / 2, y: H - 8, 'text-anchor': 'middle' }, 'Glücklich sein  →'));
  svg.append(text({ class: 'ax', x: 12, y: m.t + ih / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${m.t + ih / 2})` }, 'Aktivierung  →'));
  const recent = new Set(info.days.slice(-7));
  pts.filter(p => !recent.has(p.d)).forEach(p => svg.append(sv('circle', { class: 'dt', cx: X(p.x), cy: Y(p.y), r: 4 })));
  pts.filter(p => recent.has(p.d)).forEach(p => svg.append(sv('circle', { class: 'prpt', cx: X(p.x), cy: Y(p.y), r: 5 })));
  const mx = mean(pts.map(p => p.x)), my = mean(pts.map(p => p.y));
  svg.append(sv('path', { class: 'avgm', d: `M${X(mx) - 7} ${Y(my)}h14M${X(mx)} ${Y(my) - 7}v14` }));
  const rd = h('div', { class: 'readout', role: 'status' }, 'Türkis: letzte 7 Tage. Kreuz: Durchschnitt (' + f1(mx) + ' / ' + f1(my) + '). Tippe auf einen Punkt.');
  svg.addEventListener('pointerdown', ev => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W, py = (ev.clientY - r.top) / r.height * H;
    let best = null, bd = 1e9; pts.forEach(p => { const dd = (X(p.x) - px) ** 2 + (Y(p.y) - py) ** 2; if (dd < bd) { bd = dd; best = p; } });
    if (best) rd.textContent = fmt(best.d, { weekday: 'short', day: 'numeric', month: 'short' }) + ': Glücklich sein ' + f1(best.x) + ', Aktivierung ' + f1(best.y);
  });
  return h('div', null, svg, rd);
}
function metaChart(info, k, label, band) {
  const mt = metaOf(k), g = getter(k), vals = info.days.map(g);
  return lineChart({
    dates: info.days, series: [{ vals, kind: 'dots' }, { vals, kind: 'avg' }], ymin: mt.min, ymax: mt.max, ticks: [mt.min, (mt.min + mt.max) / 2, mt.max], yfmt: v => fS(k, v).replace(/,0$/, ''), band, label: 'Verlauf ' + label,
    read: i => { const w = vals.slice(Math.max(0, i - 6), i + 1).filter(x => x != null); return fmt(info.days[i], { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + (vals[i] != null ? fS(k, vals[i]) : 'nicht erfasst') + (w.length ? ' · Ø 7 Tage ' + fS(k, mean(w)) : ''); },
    empty: 'Für diesen Regler gibt es im Zeitraum noch keine Werte.'
  });
}
function secBefinden(info) {
  const opts = [...SLIDERS().map(([k, l]) => [k, l]), ['index', 'Wohlbefinden']];
  if (!opts.some(o => o[0] === AN.line)) AN.line = 'glueck';
  const lbl = opts.find(o => o[0] === AN.line)[1];
  const chips = h('div', { class: 'chips' }, opts.map(([k, l]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(k === AN.line), onclick: () => { AN.line = k; render(); } }, l)));
  const chart = metaChart(info, AN.line, lbl);
  const sl = SLIDERS();
  const hm = heat(sl.map(([k, l]) => [k, l]), WD, (k, j) => { const v = info.days.filter(d => wdIdx(d) === j).map(d => sval(d, k)).filter(x => x != null); return v.length ? { k, v: mean(v) } : null; },
    { fmt: o => fS(o.k, o.v).replace(/,0$/, ''), color: o => [Math.round(6 + 56 * Math.max(0, Math.min(10, nrm(o.k, o.v))) / 10), 'var(--accent)'], title: (k, j, o) => fS(o.k, o.v) });
  return sec('befinden', 'Befinden', 'Verlauf, Wochenmuster und Stimmungsfeld',
    h('div', { class: 'card' }, h('h2', null, 'Verlauf'), chips, chart, note('Punkte sind einzelne Tage, die Linie ist der gleitende Durchschnitt über 7 Tage.')),
    h('div', { class: 'grid2' },
      h('div', { class: 'card' }, h('h2', null, 'Wochentage'), hm, h('p', { class: 'hint' }, 'Durchschnitt je Wochentag. Kräftigere Farbe bedeutet höheren Wert.')),
      h('div', { class: 'card' }, h('h2', null, 'Stimmungsfeld'), circumplex(info), h('p', { class: 'hint' }, 'Nach dem Circumplex-Modell der Emotionen (Russell): waagerecht angenehm bis unangenehm, senkrecht ruhig bis aktiviert. Aktivierung ist hier der Mittelwert aus Energie und Stress.'))));
}

/* ---------- Aktivitäten ---------- */
function secAktivitaeten(info) {
  const fd = info.days.filter(filled), nf_ = fd.length;
  const stats = ACTS.concat(LEGACY_ACTS).map(([k, l]) => {
    let days = 0, min = 0; fd.forEach(d => { const a = DM.get(d).acts; if (k in a) { days++; min += a[k] || 0; } });
    return { k, l, days, min };
  }).filter(x => x.days).sort((a, b) => b.days - a.days);
  const freq = stats.length
    ? hbars(stats.map(s => ({ label: s.l, value: s.days, text: s.days + ' T.' + (s.min ? ' · ' + fmtDur(s.min) : '') })), Math.max(...stats.map(s => s.days)))
    : h('p', { class: 'empty' }, 'Im Zeitraum sind noch keine Aktivitäten erfasst.');
  const weeks = weeksOf(info);
  const gm = (d, g) => { const a = DM.get(d)?.acts; return a ? g[1].reduce((s, k) => s + (a[k] || 0), 0) : 0; };
  const series = AGROUPS.map(g => ({ name: g[0], color: g[2], vals: weeks.map(w => { let s = 0; for (let i = 0; i < 7; i++) { const d = addDays(w, i); if (d >= info.start && d <= info.end) s += gm(d, g); } return s / 60; }) }));
  const hasTime = series.some(s => s.vals.some(v => v > 0));
  const stack = hasTime ? h('div', null, stackChart({
    labels: weeks.map(wkLabel), series, label: 'Zeit pro Woche und Bereich', yfmt: v => f1(v).replace(/,0$/, '') + ' h',
    read: i => 'Woche ab ' + fmt(weeks[i], { day: 'numeric', month: 'long' }) + ': ' + series.filter(s => s.vals[i] > 0).map(s => s.name + ' ' + f1(s.vals[i]) + ' h').join(' · ')
  }), legend(AGROUPS.map(g => [g[0], g[2]])), note('Gezählt wird nur, wo du eine Dauer angegeben hast.')) : h('p', { class: 'empty' }, 'Sobald du bei Aktivitäten eine Dauer angibst, siehst du hier die Zeitverteilung pro Woche.');
  const areas = AGROUPS.map(g => { let n = 0; fd.forEach(d => { const a = DM.get(d).acts; if (g[1].some(k => k in a)) n++; }); return { label: g[0], value: nf_ ? n / nf_ * 7 : 0, color: g[2], text: f1(nf_ ? n / nf_ * 7 : 0) + ' Tage' }; });
  const sportSet = new Set(), medSet = new Set(), stretchSet = new Set();
  DM.forEach((e, d) => { if ('kraft' in e.acts || 'kardio' in e.acts || 'spiel' in e.acts) sportSet.add(d); if ('meditation' in e.acts) medSet.add(d); if ('dehnen' in e.acts) stretchSet.add(d); });
  const rs = [['Sport', runs(sportSet)], ['Meditation', runs(medSet)], ['Dehnen', runs(stretchSet)]];
  return sec('aktivitaeten', 'Aktivitäten', 'Wie du deine Tage verbringst',
    h('div', { class: 'grid2' },
      h('div', { class: 'card' }, h('h2', null, 'Häufigkeit'), freq),
      h('div', { class: 'card' }, h('h2', null, 'Bereiche, Tage pro Woche'), nf_ ? hbars(areas, 7) : h('p', { class: 'empty' }, 'Noch keine Daten.'), h('p', { class: 'hint' }, 'Hochgerechnet aus den erfassten Tagen. So siehst du, was in deiner Woche zu kurz kommt.'))),
    h('div', { class: 'card' }, h('h2', null, 'Zeit pro Woche'), stack),
    h('div', { class: 'stats5', style: 'margin-top:16px' }, rs.map(([l, r]) => h('div', { class: 'card stat' }, h('b', { class: 'num' }, String(r.cur)), h('span', null, l + ' in Folge · Rekord ' + r.best)))));
}

/* ---------- Gym ---------- */
function hashKey(s) { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); }
const exGroup = name => S['x_' + hashKey(exKey(name))]?.group || '';
function exerciseStats() {
  const map = new Map(), prs = [], t = today();
  all('workout').sort((a, b) => a.date.localeCompare(b.date)).forEach(w => (w.exercises || []).forEach(e => {
    const k = exKey(e.name); let best = null, bestSet = null, top = null, vol = 0;
    e.sets.forEach(s => {
      if (s.kg != null && s.reps > 0) { const v = s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30); if (best == null || v > best) { best = v; bestSet = s; } }
      if (s.kg != null && (top == null || s.kg > top)) top = s.kg; vol += (s.kg || 0) * (s.reps || 0);
    });
    if (!map.has(k)) map.set(k, { key: k, name: e.name, list: [] });
    const m = map.get(k); m.name = e.name; m.list.push({ date: w.date, e1: best, top, vol, set: bestSet, nsets: e.sets.length });
  }));
  map.forEach(m => {
    let run = 0, last = null; m.list.forEach(x => { x.pr = x.e1 != null && x.e1 > run + 1e-9 && run > 0; if (x.e1 != null && x.e1 > run) { run = x.e1; last = x; } });
    if (last) prs.push({ name: m.name, e1: last.e1, date: last.date, set: last.set, recent: Math.round((parse(t) - parse(last.date)) / 864e5) <= 14 && m.list.filter(x => x.e1 != null).length > 1 });
  });
  prs.sort((a, b) => b.date.localeCompare(a.date));
  return { map, prs };
}
function secGym(info) {
  const ws = all('workout'), inR = ws.filter(w => w.date >= info.start && w.date <= info.end), { map, prs } = exerciseStats();
  if (!ws.length) return sec('gym', 'Training', 'Training und Fortschritt', h('p', { class: 'empty' }, 'Sobald du Trainings erfasst, erscheint hier der Fortschritt.'));
  const weeks = weeksOf(info);
  const wk = weeks.map(w => inR.filter(x => x.date >= w && x.date <= addDays(w, 6)));
  const cnt = [{ name: 'Trainings', color: 'var(--accent)', vals: wk.map(a => a.length) }];
  const vol = [{ name: 'Volumen', color: 'var(--accent)', vals: wk.map(a => a.reduce((s, x) => s + volume(x), 0)) }];
  const kF = v => v >= 1000 ? f1(v / 1000).replace(/,0$/, '') + ' t' : f0(v) + ' kg';
  let exNames = [...map.values()].filter(m => m.list.some(x => x.e1 != null)); if (!exNames.length) exNames = [...map.values()];
  exNames = exNames.sort((a, b) => b.list[b.list.length - 1].date.localeCompare(a.list[a.list.length - 1].date));
  if (!AN.ex || !map.has(AN.ex)) AN.ex = exNames[0].key;
  const sel = map.get(AN.ex), L = sel.list;
  const sess = h('div', { class: 'chips' }, exNames.map(m => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(m.key === AN.ex), onclick: () => { AN.ex = m.key; render(); } }, m.name)));
  const prChart = lineChart({
    dates: L.map(x => x.date), series: [{ vals: L.map(x => x.e1), kind: 'line' }, { vals: L.map(x => x.pr ? x.e1 : null), kind: 'pr' }], label: 'Geschätztes 1RM ' + sel.name, yfmt: v => f0(v) + ' kg',
    read: i => fmt(L[i].date, { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' }) + ': geschätzt ' + (L[i].e1 != null ? f1(L[i].e1) + ' kg' : '–') + (L[i].set ? ' (bestes Set ' + nf.format(L[i].set.kg) + ' × ' + L[i].set.reps + ')' : '') + (L[i].pr ? ' · neuer Bestwert' : ''),
    empty: 'Für diese Übung fehlen Gewicht und Wiederholungen.'
  });
  const groupSel = h('div', { class: 'row', style: 'margin-top:8px' }, h('span', { class: 'muted small' }, 'Muskelgruppe:'),
    MUSCLES.map(g => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(exGroup(sel.name) === g), onclick: () => { const id = 'x_' + hashKey(sel.key); if (exGroup(sel.name) === g) del(id); else put({ id, kind: 'exmeta', name: sel.name, group: g }); render(); } }, g)));
  const sets = {}; inR.forEach(w => (w.exercises || []).forEach(e => { const g = exGroup(e.name) || 'Nicht zugeordnet'; sets[g] = (sets[g] || 0) + e.sets.length; }));
  const setItems = Object.entries(sets).sort((a, b) => b[1] - a[1]).map(([g, n]) => ({ label: g, value: n, text: n + ' Sätze', color: g === 'Nicht zugeordnet' ? 'var(--line)' : null }));
  const last = {}; ws.forEach(w => (w.exercises || []).forEach(e => { const g = exGroup(e.name); if (g && (!last[g] || w.date > last[g])) last[g] = w.date; }));
  const pause = MUSCLES.filter(g => last[g]).map(g => ({ g, d: Math.round((parse(today()) - parse(last[g])) / 864e5) })).sort((a, b) => b.d - a.d);
  return sec('gym', 'Training', 'Training, Fortschritt und Belastung',
    h('div', { class: 'grid2' },
      h('div', { class: 'card' }, h('h2', null, 'Trainings pro Woche'), stackChart({ W: 440, labels: weeks.map(wkLabel), series: cnt, label: 'Trainings pro Woche', yfmt: v => f0(v), read: i => 'Woche ab ' + fmt(weeks[i], { day: 'numeric', month: 'long' }) + ': ' + cnt[0].vals[i] + ' Trainings' })),
      h('div', { class: 'card' }, h('h2', null, 'Volumen pro Woche'), stackChart({ W: 440, labels: weeks.map(wkLabel), series: vol, label: 'Volumen pro Woche', yfmt: kF, read: i => 'Woche ab ' + fmt(weeks[i], { day: 'numeric', month: 'long' }) + ': ' + kF(vol[0].vals[i]) }))),
    h('div', { class: 'card' }, h('h2', null, 'Fortschritt je Übung'), sess, prChart, groupSel,
      note('Geschätztes 1RM (Epley: Gewicht × (1 + Wdh. ÷ 30)) macht Sätze mit verschiedenen Wiederholungen vergleichbar. Bei mehr als etwa 12 Wiederholungen ist die Schätzung ungenau. Große Punkte markieren neue Bestwerte. Gesamter Verlauf, nicht nur der gewählte Zeitraum.')),
    h('div', { class: 'grid2', style: 'margin-top:16px' },
      h('div', { class: 'card' }, h('h2', null, 'Muskelgruppen im Zeitraum'), setItems.length ? hbars(setItems, Math.max(...setItems.map(x => x.value))) : h('p', { class: 'empty' }, 'Im Zeitraum kein Training.'), h('p', { class: 'hint' }, 'Ordne Übungen oben einer Muskelgruppe zu, damit sie hier gezählt werden.')),
      h('div', { class: 'card' }, h('h2', null, 'Pausen'), pause.length ? hbars(pause.map(p => ({ label: p.g, value: Math.min(p.d, 28), text: p.d === 0 ? 'heute' : 'vor ' + p.d + (p.d === 1 ? ' Tag' : ' Tagen') })), 28) : h('p', { class: 'empty' }, 'Noch keine Übung einer Muskelgruppe zugeordnet.'))),
    prs.length ? h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Bestwerte (geschätztes 1RM)'), h('div', { class: 'list' }, prs.slice(0, 10).map(p => h('div', { class: 'item', style: 'min-height:48px;padding:10px 0' }, h('span', { class: 't' }, p.name), h('span', { class: 'num small muted', style: 'text-align:right' }, f1(p.e1) + ' kg · ' + fmt(p.date, { day: 'numeric', month: 'short', year: '2-digit' }) + (p.recent ? ' · neu' : ''))))) ) : null);
}

/* ---------- Tracker ---------- */
function secHabTrack(info) {
  const mets = all('metric').sort((a, b) => a.created - b.created);
  const mcards = mets.length ? mets.map(m => {
    const all_ = all('mval').filter(v => v.metric === m.id).sort((a, b) => a.date.localeCompare(b.date)), inR = all_.filter(v => v.date >= info.start);
    const byD = new Map(inR.map(v => [v.date, v.value])), vals = info.days.map(d => byD.get(d) ?? null), v = inR.map(x => x.value);
    const u = m.unit ? ' ' + m.unit : '';
    return h('div', { class: 'card' }, h('div', { class: 'cardhead' }, h('div', null, h('div', { style: 'font-weight:600' }, m.name), v.length ? h('div', { class: 'muted small num' }, 'Ø ' + nf.format(mean(v)) + u + ' · min ' + nf.format(Math.min(...v)) + ' · max ' + nf.format(Math.max(...v)) + ' · ' + v.length + ' Werte') : h('div', { class: 'muted small' }, 'Keine Werte im Zeitraum')),
      v.length > 1 ? h('div', { class: 'num small', style: 'text-align:right' }, (v[v.length - 1] - v[0] >= 0 ? '▲ +' : '▼ −') + nf.format(Math.abs(v[v.length - 1] - v[0])) + u) : null),
      v.length ? lineChart({ dates: info.days, series: [{ vals, kind: 'line' }, { vals, kind: 'avg' }], h: 200, label: 'Verlauf ' + m.name, read: i => fmt(info.days[i], { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + (vals[i] != null ? nf.format(vals[i]) + u : 'kein Wert') }) : null);
  }) : [h('p', { class: 'empty' }, 'Noch keine Tracker angelegt.')];
  return sec('tracker', 'Tracker', 'Deine Messwerte im Zeitraum',
    h('div', { class: 'grid2' }, mcards));
}

/* ---------- Gesundheit ---------- */
AN.hl = 'schlafdauer';
function secGesundheit(info) {
  const days = info.days, fd = days.filter(filled).length;
  const avg = k => avgOver(days, k);
  const aD = avg('schlafdauer'), aQ = avg('schlaf'), aB = avg('bett'), aW = avg('aufstehen'), aG = avg('gesund');
  const bedVals = days.map(d => sval(d, 'bett')).filter(x => x != null);
  const reg = bedVals.length >= 7 ? Math.round(sdev(bedVals)) : null;
  const wake = (we) => { const v = days.filter(d => (wdIdx(d) >= 5) === we).map(d => sval(d, 'aufstehen')).filter(x => x != null); return v.length >= 2 ? mean(v) : null; };
  const wkWe = wake(true), wkDay = wake(false), jet = wkWe != null && wkDay != null ? Math.round(wkWe - wkDay) : null;
  const tile = (b, l, sub) => h('div', { class: 'card stat' }, h('b', { class: 'num', style: String(b).length > 9 ? 'font-size:clamp(17px,2.2vw,22px);overflow-wrap:anywhere' : '' }, b), h('span', null, l), sub ? h('span', { class: 'delta' }, sub) : null);
  const short = aD ? days.filter(d => (sval(d, 'schlafdauer') ?? 99) < 7).length : 0;
  const tiles = h('div', { class: 'stats5' },
    tile(aD ? fS('schlafdauer', aD.m) : '–', 'Ø Schlafdauer', aD ? aD.n + ' Nächte, davon ' + short + ' unter 7 h' : ''),
    tile(aQ ? f1(aQ.m) : '–', 'Ø Schlafqualität', ''),
    tile(aB ? fS('bett', aB.m) : '–', 'Ø ins Bett', aW ? 'Ø aufgestanden ' + fS('aufstehen', aW.m) : ''),
    tile(reg != null ? '± ' + reg + ' Min' : '–', 'Regelmäßigkeit', reg != null ? 'Streuung der Bettzeit' : 'ab 7 Werten'),
    tile(aG ? f1(aG.m) : '–', 'Ø Gesundheitsgefühl', jet != null ? 'Wochenende: ' + (jet >= 0 ? '+' : '−') + Math.abs(jet) + ' Min beim Aufstehen' : ''));
  const opts = [['schlafdauer', 'Schlafdauer'], ['schlaf', 'Schlafqualität'], ['bett', 'Ins Bett'], ['aufstehen', 'Aufgestanden'], ['gesund', 'Gesundheitsgefühl']];
  if (!opts.some(o => o[0] === AN.hl)) AN.hl = 'schlafdauer';
  const lbl = opts.find(o => o[0] === AN.hl)[1];
  const chips = h('div', { class: 'chips' }, opts.map(([k, l]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(k === AN.hl), onclick: () => { AN.hl = k; render(); } }, l)));
  const chart = metaChart(info, AN.hl, lbl, AN.hl === 'schlafdauer' ? [7, 9] : null);
  const sy = SYMPTOMS.map(([k, l]) => { let n = 0, last = null; days.forEach(d => { if (filled(d) && k in DM.get(d).acts) { n++; last = d; } }); return { label: l, value: n, last, text: n + ' Tage' + (fd ? ' (' + Math.round(n / fd * 100) + ' %)' : '') }; });
  const syShown = sy.filter(x => x.value > 0).sort((x, y) => y.value - x.value);
  const syBox = fd ? h('div', null, syShown.length ? hbars(syShown, Math.max(1, ...syShown.map(x => x.value))) : h('p', { class: 'empty' }, 'Im Zeitraum keine Beschwerden erfasst.'),
    h('p', { class: 'hint' }, sy.filter(x => x.last).map(x => x.label + ': zuletzt ' + fmt(x.last, { day: 'numeric', month: 'long' })).join(' · ') || 'Im Zeitraum keine Beschwerden erfasst.')) : h('p', { class: 'empty' }, 'Noch keine Tage erfasst.');
  return sec('gesundheit', 'Gesundheit', 'Schlaf, Gesundheitsgefühl und Beschwerden',
    tiles,
    h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Verlauf'), chips, chart,
      note(AN.hl === 'schlafdauer' ? 'Der getönte Bereich zeigt 7 bis 9 Stunden, die für Erwachsene üblicherweise empfohlen werden (Konsensempfehlung von AASM und SRS: mindestens 7 Stunden). Das ist eine Orientierung und keine Diagnose.' : 'Punkte sind einzelne Tage, die Linie ist der gleitende Durchschnitt über 7 Tage. Die Bettzeit läuft von 18:00 bis 06:00, später ist weiter oben.')),
    h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Beschwerden im Zeitraum'), syBox,
      note('Regelmäßigkeit: Je kleiner die Streuung der Bettzeit, desto gleichmäßiger dein Rhythmus. Der Wochenend-Unterschied beim Aufstehen ähnelt dem „Social Jetlag“. Auswertung nur zur eigenen Orientierung, kein Ersatz für ärztlichen Rat.')));
}

/* ---------- Kreativität ---------- */
const KR = [['kr_musik', 'Musik', 'var(--c1)'], ['kr_schreiben', 'Schreiben', 'var(--c2)'], ['kr_malen', 'Malen', 'var(--c3)'], ['kr_dnd', 'DnD', 'var(--c4)'], ['kr_prog', 'Programmieren', 'var(--c5)']];
function secKreativ(info) {
  const days = info.days, tot = days.map(d => sval(d, 'kr_gesamt')), have = tot.filter(x => x != null);
  if (!have.length) return sec('kreativ', 'Kreativität', 'Musik, Schreiben, Malen, DnD und Programmieren', h('p', { class: 'empty' }, 'Sobald du im Tagebuch Kreativzeit einträgst, erscheint hier die Auswertung.'));
  const sum = have.reduce((a, b) => a + b, 0), activeDays = have.filter(x => x > 0).length;
  const set = new Set(); DM.forEach((e, d) => { if ((e.sl.kr_gesamt || 0) > 0) set.add(d); });
  const r = runs(set);
  const per = KR.map(([k, l, c]) => ({ k, l, c, v: days.reduce((a, d) => a + (sval(d, k) || 0), 0) })).sort((a, b) => b.v - a.v);
  const tile = (b, l, sub) => h('div', { class: 'card stat' }, h('b', { class: 'num', style: String(b).length > 9 ? 'font-size:clamp(17px,2.2vw,22px);overflow-wrap:anywhere' : '' }, b), h('span', null, l), sub ? h('span', { class: 'delta' }, sub) : null);
  const tiles = h('div', { class: 'stats5' },
    tile(f1(sum) + ' h', 'Kreativzeit im Zeitraum', 'Ø ' + f1(mean(have)) + ' h an erfassten Tagen'),
    tile(activeDays + ' / ' + have.length, 'Tage mit Kreativzeit', Math.round(activeDays / have.length * 100) + ' % der erfassten Tage'),
    tile(String(r.cur), 'Tage in Folge', 'Rekord ' + r.best),
    tile(per[0].v > 0 ? per[0].l : '–', 'Meiste Zeit', per[0].v > 0 ? f1(per[0].v) + ' h' : ''));
  const weeks = weeksOf(info);
  const series = KR.map(([k, l, c]) => ({ name: l, color: c, vals: weeks.map(w => { let s = 0; for (let i = 0; i < 7; i++) { const d = addDays(w, i); if (d >= info.start && d <= info.end) s += sval(d, k) || 0; } return s; }) }));
  const stack = stackChart({ labels: weeks.map(wkLabel), series, label: 'Kreativzeit pro Woche', yfmt: v => f1(v).replace(/,0$/, '') + ' h',
    read: i => 'Woche ab ' + fmt(weeks[i], { day: 'numeric', month: 'long' }) + ': ' + (series.filter(s => s.vals[i] > 0).map(s => s.name + ' ' + f1(s.vals[i]) + ' h').join(' · ') || 'keine Kreativzeit') });
  const outs = [['glueck', 'Glücklich sein'], ['energie', 'Energie'], ['stress', 'Stress'], ['sinn', 'Sinn'], ['erfolg', 'Erfolgsgefühl'], ['index', 'Wohlbefinden']];
  const yes = days.filter(d => (sval(d, 'kr_gesamt') || 0) > 0), no = days.filter(d => sval(d, 'kr_gesamt') === 0 || (sval(d, 'kr_gesamt') == null && filled(d)));
  const rows = outs.map(([k, l]) => {
    const a = avgOver(yes, k), b = avgOver(no, k), ok = a && b && a.n >= 3 && b.n >= 3;
    return h('tr', null, h('td', null, l), h('td', null, ok ? f1(a.m) : '–'), h('td', null, ok ? f1(b.m) : '–'), h('td', null, ok ? (a.m - b.m >= 0 ? '+' : '−') + f1(Math.abs(a.m - b.m)) : '–'));
  });
  return sec('kreativ', 'Kreativität', 'Musik, Schreiben, Malen, DnD und Programmieren',
    tiles,
    h('div', { class: 'grid2' },
      h('div', { class: 'card' }, h('h2', null, 'Verteilung im Zeitraum'), hbars(per.map(p => ({ label: p.l, value: p.v, color: p.c, text: f1(p.v) + ' h' + (sum ? ' · ' + Math.round(p.v / sum * 100) + ' %' : '') })), Math.max(0.5, per[0].v))),
      h('div', { class: 'card' }, h('h2', null, 'Kreative und andere Tage'),
        h('div', { class: 'scroll' }, h('table', { class: 'cmp' }, h('thead', null, h('tr', null, h('th', null, 'Ø Wert'), h('th', null, 'mit Kreativzeit'), h('th', null, 'ohne'), h('th', null, 'Unterschied'))), h('tbody', null, rows))),
        h('p', { class: 'hint' }, yes.length + ' Tage mit, ' + no.length + ' Tage ohne Kreativzeit. Aussagen dazu erst ab 3 Tagen je Seite. Prüfung auf Zusammenhänge steht unter „Zusammenhänge“.'))),
    h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Kreativzeit pro Woche'), stack, legend(KR.map(k => [k[1], k[2]]))),
    h('div', { class: 'card', style: 'margin-top:16px' }, h('h2', null, 'Verlauf pro Tag'), metaChart(info, 'kr_gesamt', 'Kreativzeit gesamt'),
      note('Die Kreativzeit kommt aus den fünf Reglern Musik, Schreiben, Malen, DnD und Programmieren. Das Icon „Kreativ“ bei den Aktivitäten ist davon getrennt und fließt hier nicht ein.')));
}

/* ---------- Seite ---------- */
function viewAnalyse() {
  if (!AN.demo) return viewAnalyseCore();
  return withData(viewAnalyseCore);
}
/* Testmodus: führt fn kurz mit dem Testdatensatz aus; deine echten Daten (S) bleiben unberührt. */
let DEMO_CACHE = null;
let WD_DEPTH = 0;
function withData(fn) {
  if (!AN.demo || WD_DEPTH > 0) return fn();
  WD_DEPTH++;
  const real = S; S = DEMO_CACHE || (DEMO_CACHE = buildDemoData());
  try { buildDM(); return fn(); } finally { WD_DEPTH--; S = real; DM = new Map(); WK = new Set(); }
}
function viewAnalyseCore() {
  buildDM();
  const info = rangeInfo(), corr = computeCorr(info);
  const tabs = h('div', { class: 'tabs', style: 'margin:0' }, RANGES.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(AN.range === v), onclick: () => { AN.range = v; render(); } }, l)));
  const jump = [['ueberblick', 'Überblick'], ['korr', 'Zusammenhänge'], ['befinden', 'Befinden'], ['gesundheit', 'Gesundheit'], ['kreativ', 'Kreativität'], ['aktivitaeten', 'Aktivitäten'], ['gym', 'Training'], ['tracker', 'Tracker']];
  return h('div', null,
    h('div', { class: 'head' }, h('div', null, h('h1', null, 'Analyse'), h('p', { class: 'sub' }, AN.demo ? 'Testdatensatz: erfundene Beispieldaten, getrennt von deinen echten Einträgen' : 'Auswertung deiner Tagebuch-, Trainings- und Trackerdaten')), tabs),
    h('div', { class: 'tabs', style: 'margin:0 0 12px;align-self:flex-start' }, [[false, 'Meine Daten'], [true, 'Testdatensatz']].map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(AN.demo === v), onclick: () => { AN.demo = v; render(); } }, l))),
    AN.demo ? h('div', { class: 'card', style: 'margin-bottom:12px;border-color:var(--accent)' }, h('h2', null, 'Testmodus'), h('p', { class: 'small', style: 'margin:0 0 8px' }, DEMO_DAYS + ' Tage Beispieldaten. Sie werden nicht gespeichert und fließen nicht in deine echte Analyse ein. Eingebaute Muster, die die Auswertung finden sollte:'), h('ul', { class: 'ins' }, DEMO_PATTERNS.map(x => h('li', null, x)))) : null,
    h('div', { class: 'jump' }, jump.map(([id, l]) => h('button', { class: 'chip', type: 'button', onclick: () => document.getElementById('an-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, l))),
    secOverview(info, corr), secCorr(info, corr), secBefinden(info), secGesundheit(info), secKreativ(info), secAktivitaeten(info), secGym(info), secHabTrack(info));
}
