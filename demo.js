/* Testdatensatz für die Analyse. Wird nur im Testmodus der Analyse verwendet und nie gespeichert. */
const DEMO_DAYS = 150;
const DEMO_PATTERNS = [
  'Mehr Schlaf → am Folgetag mehr Energie',
  'Draußen-Tage → höheres Glücklich sein am selben Tag',
  'Krafttraining-Tage → weniger Stress',
  'Mehr Zocken → weniger produktive Stunden',
  'Mehr Musik → höheres Sinn-Gefühl',
  'Kopfschmerzen nach kurzen Nächten'
];
function buildDemoData() {
  let seed = 20260101; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const nz = () => (rnd() + rnd() + rnd() - 1.5) * 1.6;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v), r5 = v => Math.round(v * 2) / 2;
  const D = {}, put_ = o => { D[o.id] = o; };
  const t = today();
  let prevSleep = 7.5, lift = { bank: 60, ruder: 55, kniebeuge: 80, kreuz: 100 };
  const metrics = [{ id: 'm_demo_gewicht', name: 'Gewicht', unit: 'kg' }, { id: 'm_demo_puls', name: 'Ruhepuls', unit: 'bpm' }];
  metrics.forEach((m, i) => put_({ id: m.id, kind: 'metric', name: m.name, unit: m.unit, created: i }));
  let weight = 82;
  const exs = [['Bankdrücken', 'Brust'], ['Rudern', 'Rücken'], ['Kniebeuge', 'Beine'], ['Kreuzheben', 'Rücken']];
  exs.forEach(([n, g]) => put_({ id: 'x_' + hashKey(exKey(n)), kind: 'exmeta', group: g }));
  for (let i = DEMO_DAYS; i >= 1; i--) {
    const d = addDays(t, -i), wd = (parse(d).getDay() + 6) % 7, work = wd < 5;
    const lifting = wd === 0 || wd === 2 || wd === 4, stretch = wd === 6;
    /* Schlaf der letzten Nacht */
    const sleepH = r5(cl(7.3 + nz() * 1.2 - (wd === 0 ? 0.5 : 0) + (wd >= 5 ? 0.4 : 0), 4.5, 10));
    const bettClock = 1320 + Math.round((rnd() * 150 + (wd >= 5 ? 60 : 0)) / 15) * 15;
    const wake = Math.round(((bettClock + sleepH * 60) % 1440) / 15) * 15;
    const outdoor = rnd() < 0.4, music = rnd() < 0.4 ? r5(0.5 + rnd() * 2.5) : 0;
    const gaming = rnd() < 0.5 ? r5(rnd() * 5) : 0;
    const acts = {}, sl = {};
    if (rnd() < 0.93) { // an ca. 7 % der Tage kein Eintrag
      sl.schlaf = cl(r1(3 + (sleepH - 6) * 1.3 + nz()), 1, 10);
      sl.bett = bettClock - 1080; sl.aufstehen = cl(wake, 180, 720);
      sl.energie = cl(r1(5 + (prevSleep - 7.5) * 1.1 + nz() * 1.2), 0, 10);
      sl.glueck = cl(r1(5 + (outdoor ? 1.8 : 0) + nz() * 1.2), 0, 10);
      sl.stress = cl(r1(5.5 - (lifting ? 1.6 : 0) + nz() * 1.3), 0, 10);
      sl.sinn = cl(r1(4.8 + music * 0.7 + nz() * 1.1), 0, 10);
      sl.ruhe = cl(r1(5.5 - (sl.stress - 5) * 0.4 + nz()), 0, 10);
      sl.erfolg = cl(r1(5 + nz() * 1.5), 0, 10);
      sl.essen = cl(r1(5.5 + nz() * 1.8), 0, 10);
      sl.gesund = cl(r1(7 + nz()), 0, 10);
      sl.zocken_h = gaming;
      sl.produktiv_h = r5(cl((work ? 6 : 2) - gaming * 0.8 + nz() * 1.2, 0, 12));
      sl.lernen_h = r5(cl((work ? 1.5 : 0.5) + nz(), 0, 10));
      sl.sport_h = lifting ? r5(1 + rnd()) : 0;
      sl.short_h = r5(rnd() * 2); sl.long_h = r5(rnd() * 2.5);
      sl.kr_musik = music; sl.kr_schreiben = rnd() < 0.15 ? 1 : 0; sl.kr_malen = rnd() < 0.1 ? 1.5 : 0; sl.kr_dnd = wd === 5 && rnd() < 0.5 ? 3 : 0; sl.kr_prog = rnd() < 0.3 ? r5(1 + rnd() * 3) : 0;
      sl.sex_zeit = rnd() < 0.2 ? r5(0.5 + rnd() * 1.5) : 0; if (sl.sex_zeit > 0) sl.sex_gefuehl = cl(r1(7 + nz()), 0, 10);
      Object.keys(sl).forEach(k => { if (!['bett', 'aufstehen', 'glueck', 'energie', 'stress', 'sinn'].includes(k) && rnd() < 0.06) delete sl[k]; });
      if (work) acts[rnd() < 0.6 ? 'homeoffice' : 'office'] = 480;
      if (lifting) acts.kraft = 60; if (stretch) acts.dehnen = 30; if (rnd() < 0.15) acts.kardio = 45;
      if (outdoor) acts.draussen = 60 * (1 + Math.floor(rnd() * 2));
      if (sl.lernen_h >= 1.5) acts.lernen = 90; if (rnd() < 0.3) acts.lesen = 30; if (rnd() < 0.3) acts.freunde = 120;
      if (rnd() < 0.15) acts.gespraeche = 60; if (rnd() < 0.15) acts.gedanken = 30; if (rnd() < 0.25) acts.meditation = 15;
      if (gaming > 0) acts[rnd() < 0.5 ? 'zocken_komp' : 'zocken_ent'] = gaming * 60;
      if (wd === 5 || wd === 6) { if (rnd() < 0.4) acts.haushalt = 60; }
      if (i > 20 && i < 30) acts.urlaub = 0;
      if (sleepH < 6.3 && rnd() < 0.5) acts.kopf = 0;
      if (lifting && rnd() < 0.3) acts.muskel = 0;
      if (rnd() < 0.03) acts.schnupfen = 0;
      D['d_' + d] = { id: 'd_' + d, kind: 'diary', date: d, mood: 0, text: 'Testeintrag', acts, sliders: sl };
    }
    prevSleep = sleepH;
    /* Training */
    if (lifting || stretch) {
      lift.bank += 0.25 * (rnd() < 0.5); lift.ruder += 0.25 * (rnd() < 0.5); lift.kniebeuge += 0.5 * (rnd() < 0.5); lift.kreuz += 0.5 * (rnd() < 0.5);
      const set = (kg, reps) => ({ kg: Math.round(kg * 2) / 2, reps });
      let name, ex;
      if (stretch) { name = 'Dehnen'; ex = [{ name: 'Hüftbeuger', mode: 'dauer', sets: [{ sec: 60 }, { sec: 60 }] }, { name: 'Brustdehnung', mode: 'dauer', sets: [{ sec: 45 }] }]; }
      else if (wd === 2) { name = 'Limbs'; ex = [{ name: 'Kniebeuge', sets: [set(lift.kniebeuge, 8), set(lift.kniebeuge, 8), set(lift.kniebeuge - 5, 10)] }, { name: 'Kreuzheben', sets: [set(lift.kreuz, 5), set(lift.kreuz, 5)] }]; }
      else { name = 'Torso'; ex = [{ name: 'Bankdrücken', sets: [set(lift.bank, 8), set(lift.bank, 7), set(lift.bank - 5, 9)] }, { name: 'Rudern', sets: [set(lift.ruder, 10), set(lift.ruder, 9)] }]; }
      if (rnd() < 0.9) put_({ id: 'w_demo_' + d, kind: 'workout', date: d, name, exercises: ex });
    }
    /* Tracker */
    weight += (rnd() - 0.55) * 0.25;
    if (rnd() < 0.7) put_({ id: 'v_m_demo_gewicht_' + d, kind: 'mval', metric: 'm_demo_gewicht', date: d, value: Math.round(weight * 10) / 10 });
    if (rnd() < 0.4) put_({ id: 'v_m_demo_puls_' + d, kind: 'mval', metric: 'm_demo_puls', date: d, value: Math.round(62 - (i < 60 ? 3 : 0) + nz() * 2) });
  }
  return D;
}
