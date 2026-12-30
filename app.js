'use strict';
const $ = s => document.querySelector(s);
const K = 'kalorien-v1';
const MEALS = ['Frühstück', 'Mittagessen', 'Abendessen', 'Snacks'];
const ACT = [[1.2, 'Kaum Bewegung (Bürojob)'], [1.375, 'Leicht aktiv (1–3× Sport/Woche)'], [1.55, 'Mäßig aktiv (3–5× Sport/Woche)'], [1.725, 'Sehr aktiv (6–7× Sport/Woche)']];
const GOAL = { lose: ['Abnehmen', -500], keep: ['Gewicht halten', 0], gain: ['Zunehmen', 300] };

const num = v => Number.isFinite(+v) ? +v : 0;
// Ergänzt fehlende Felder und repariert unbrauchbare Werte, ohne Unbekanntes wegzuwerfen.
function clean(o) {
  const s = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  const item = i => ({ ...i, name: String(i.name || 'Ohne Name'), g: num(i.g), k: num(i.k), p: num(i.p), c: num(i.c), f: num(i.f) });
  const items = l => (Array.isArray(l) ? l : []).filter(i => i && typeof i === 'object').map(item);
  s.key = typeof s.key === 'string' ? s.key : '';
  s.favs = items(s.favs);
  s.days = s.days && typeof s.days === 'object' && !Array.isArray(s.days) ? s.days : {};
  for (const k of Object.keys(s.days)) s.days[k] = { ...s.days[k], entries: items(s.days[k]?.entries), burned: num(s.days[k]?.burned) };
  s.weights = (Array.isArray(s.weights) ? s.weights : []).filter(w => w && /^\d{4}-\d\d-\d\d$/.test(w.d) && num(w.kg) > 0).sort((a, b) => a.d < b.d ? -1 : 1);
  const p = s.profile;
  s.profile = p && num(p.age) && num(p.height) && num(p.weight) ? { ...p, act: num(p.act) || 1.375, goal: GOAL[p.goal] ? p.goal : 'lose' } : null;
  return s;
}
// Unlesbare Daten werfen hier absichtlich einen Fehler: index.html bietet dann die Sicherung an, statt sie zu überschreiben.
let S;
try { S = clean(JSON.parse(localStorage.getItem(K) || 'null')); }
catch (e) { throw new Error('Gespeicherte Daten sind nicht lesbar (' + e.message + ')'); }
const save = () => {
  try { localStorage.setItem(K, JSON.stringify(S)); }
  catch { alert('Speichern hat nicht geklappt. Bitte im Profil die Daten exportieren.'); }
};
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let today = iso(new Date()), date = today, tab = S.profile ? 'today' : 'prof';
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 0 : h < 15 ? 1 : h < 17 ? 3 : 2; };
let draft = [], resList = [], meal = mealNow(), editId = null;
const asDate = id => new Date(id + 'T12:00');
const fmtDay = id => asDate(id).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
const fmtKg = v => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Mifflin-St-Jeor; Werte in Items sind immer pro 100 g (k=kcal, p/c/f=Eiweiß/Kohlenhydrate/Fett).
function goals(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const kcal = Math.max(1200, Math.round(bmr * p.act + GOAL[p.goal][1]));
  const pr = Math.round(p.weight * (p.goal === 'keep' ? 1.6 : 1.8));
  return split(kcal, pr);
}
// Tagesziele aus dem Ernährungsplan, gleiche Rechnung wie im Dashboard "Ziele 2027". Es gibt keinen automatischen Abgleich.
// Neue Werte: im Profil eintragen oder hier ändern und dabei "stand" erhöhen (dann gilt dieser Stand statt des eingetragenen).
const PLAN = {
  stand: 1, ab: '2026-12-29', kcal: 2650, p: 150,
  plus: [-250, -50, -50, -50, -50, -250, 700], // So bis Sa, Abweichung vom Schnitt
  kurzePlus: 250, kurzeSamstage: ['2027-01-30', '2027-02-27', '2027-03-27', '2027-05-01', '2027-05-29', '2027-06-26', '2027-07-24'],
  haltenAb: '2027-08-09', haltenKcal: 2900 // die letzten zwei Wochen vor dem Wettkampf ohne Defizit
};
const plan = () => {
  const own = S.plan || {}, neu = own.stand === PLAN.stand;
  return { an: own.an !== false, kcal: neu && num(own.kcal) || PLAN.kcal, p: neu && num(own.p) || PLAN.p };
};
const split = (kcal, p) => { const f = Math.round(kcal * 0.25 / 9); return { kcal, p, f, c: Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)) }; };
// Ziel für einen Tag: nach Plan (Training schon eingerechnet) oder aus den Körperdaten.
function target(id) {
  const p = plan();
  if (!p.an || id < PLAN.ab) return { ...goals(S.profile), plan: false };
  const kurz = PLAN.kurzeSamstage.includes(id), basis = id >= PLAN.haltenAb ? PLAN.haltenKcal : p.kcal;
  return { ...split(basis + (kurz ? PLAN.kurzePlus : PLAN.plus[asDate(id).getDay()]), p.p), plan: true };
}
const totals = items => items.reduce((a, i) => {
  const x = i.g / 100;
  a.k += i.k * x; a.p += i.p * x; a.c += i.c * x; a.f += i.f * x; return a;
}, { k: 0, p: 0, c: 0, f: 0 });
const day = () => S.days[date] || (S.days[date] = { entries: [], burned: 0 });

function render() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.act === 'tab:' + tab));
  $('#view').innerHTML = tab === 'today' ? vToday() : tab === 'add' ? vAdd() : tab === 'edit' ? vEdit() : tab === 'weight' ? vWeight() : vProf();
  if (tab === 'add') drawDraft();
  scrollTo(0, 0);
}

const MICON = ['🥐', '🍝', '🍽️', '🍎'];
const ring = (v, m, sz, sw, col) => {
  const r = (sz - sw) / 2, c = 2 * Math.PI * r, p = Math.min(1, Math.max(0, v / m)), h = sz / 2;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}"><circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="${sw}"/>` +
    `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 ${h} ${h})"/></svg>`;
};

function vToday() {
  const d = S.days[date] || { entries: [], burned: 0 }, g = target(date), t = totals(d.entries);
  const budget = g.kcal + (g.plan ? 0 : +d.burned || 0), left = Math.round(budget - t.k), over = left < 0;
  const strip = [-3, -2, -1, 0, 1, 2, 3].map(o => {
    const x = asDate(date); x.setDate(x.getDate() + o);
    const id = iso(x);
    return `<button class="chip ${o === 0 ? 'sel' : ''} ${id === today ? 'now' : ''}" data-act="day:${id}"><small>${x.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</small><b>${x.getDate()}</b></button>`;
  }).join('');
  const macro = (l, v, m, col, min) => `<div class=mac><div class=mr style="color:${col}">${ring(v, m, 64, 7, col)}<span>${Math.round(v)}</span></div><b>${l}</b><small>${min ? 'mind.' : 'von'} ${m} g</small></div>`;
  const meals = MEALS.map((n, mi) => {
    const es = d.entries.filter(e => e.meal === mi);
    return `<section class=card><div class=mh><span class=ic>${MICON[mi]}</span><div><b>${n}</b><small>${es.length ? Math.round(totals(es).k) + ' kcal' : 'Noch leer'}</small></div><button class=plus data-act="addmeal:${mi}" aria-label="${n} hinzufügen">+</button></div>` +
      es.map(e => `<div class=row data-act="edit:${e.id}"><span class=av>${esc(e.name[0] || '?').toUpperCase()}</span><div><span class=nm>${esc(e.name)}</span><small>${Math.round(e.g)} g · antippen zum Ändern</small></div><b class=kc>${Math.round(e.k * e.g / 100)}</b><button class=x data-act="del:${e.id}" aria-label="Löschen">×</button></div>`).join('') + '</section>';
  }).join('');
  return `<div class=strip>${strip}</div>
<section class=hero><div class=hr style="color:#fff">${ring(t.k, budget, 176, 14, over ? '#ffb4a8' : '#fff')}<div class=hc><b>${Math.abs(left)}</b><small>kcal ${over ? 'drüber' : 'übrig'}</small></div></div>
<div class=hs><div><b>${Math.round(t.k)}</b><small>Gegessen</small></div><div><b>${g.kcal}</b><small>Ziel</small></div>
<div>${g.plan ? `<b>${plan().kcal}</b><small>Ø laut Plan</small>` : `<input id=burned type=number min=0 max=5000 inputmode=numeric value="${d.burned || ''}" placeholder="0" aria-label="Aktivität in kcal"><small>Aktivität</small>`}</div></div></section>
<section class="card macros">${macro('Eiweiß', t.p, g.p, '#4f8cff', g.plan)}${macro('Kohlenhydrate', t.c, g.c, '#ffb020')}${macro('Fett', t.f, g.f, '#ff6b8a')}</section>
${meals}
${wCard()}`;
}

function wCard() {
  const l = S.weights[S.weights.length - 1];
  return `<section class=card data-act="tab:weight"><div class=mh><span class=ic>⚖️</span><div><b>Gewicht</b><small>${l ? fmtKg(l.kg) + ' kg am ' + fmtDay(l.d) : 'Noch nichts eingetragen'}</small></div><button class=plus data-act="tab:weight" aria-label="Gewicht eintragen">+</button></div></section>`;
}

function vWeight() {
  const w = S.weights, l = w[w.length - 1], diff = w.length > 1 ? l.kg - w[0].kg : 0;
  return `<h1>Gewicht</h1>
<section class=card><h3>Eintragen</h3><div class=g2><div><label>Datum</label><input id=wd type=date max="${today}" value="${today}"></div>
<div><label>Gewicht (kg)</label><input id=wk type=number step=0.1 min=30 max=300 inputmode=decimal placeholder="${esc(S.profile.weight)}"></div></div>
<button class=btn data-act=saveweight>Gewicht speichern</button><div id=werr class=err></div>
<small class=note>${plan().an ? 'Dein Kalorienziel kommt aus dem Ernährungsplan und ändert sich dadurch nicht.' : 'Der neueste Wert gilt auch für dein Tagesziel.'}</small></section>
${l ? `<section class=card><h3>Verlauf</h3><div class=wbig>${fmtKg(l.kg)}<small> kg</small></div>
<small>${w.length > 1 ? (diff > 0 ? '+' : diff < 0 ? '−' : '±') + fmtKg(Math.abs(diff)) + ' kg seit ' + asDate(w[0].d).toLocaleDateString('de-DE') : 'Ab dem zweiten Eintrag erscheint hier die Kurve.'}</small>
${w.length > 1 ? wChart(w) + '<div class=tip id=tip>Kurve antippen für einzelne Werte</div>' : ''}
${[...w].reverse().map(x => `<div class=row><div><span class=nm>${fmtKg(x.kg)} kg</span><small>${asDate(x.d).toLocaleDateString('de-DE')}</small></div><button class=x data-act="delweight:${x.d}" aria-label="Löschen">×</button></div>`).join('')}</section>` : ''}`;
}

const W = { w: 340, h: 170, l: 34, r: 14, t: 20, b: 24 };
function wScale(w) {
  const t = w.map(x => asDate(x.d).getTime()), kg = w.map(x => x.kg);
  const lo = Math.floor(Math.min(...kg) - 0.5), hi = Math.ceil(Math.max(...kg) + 0.5), t0 = t[0], t1 = t[t.length - 1];
  return { lo, hi, x: i => W.l + (t[i] - t0) / (t1 - t0) * (W.w - W.l - W.r), y: v => W.t + (hi - v) / (hi - lo) * (W.h - W.t - W.b) };
}
function wChart(w) {
  const s = wScale(w), n = w.length - 1, dm = d => asDate(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
  const grid = [s.lo, (s.lo + s.hi) / 2, s.hi].map(v => `<line x1="${W.l}" x2="${W.w - W.r}" y1="${s.y(v)}" y2="${s.y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${W.l - 6}" y="${s.y(v) + 4}" text-anchor=end>${v.toLocaleString('de-DE')}</text>`).join('');
  return `<svg class=wc viewBox="0 0 ${W.w} ${W.h}" role=img aria-label="Gewichtsverlauf, Werte in der Liste darunter">${grid}
<polyline fill=none stroke="var(--g)" stroke-width=2 stroke-linejoin=round stroke-linecap=round points="${w.map((x, i) => s.x(i).toFixed(1) + ',' + s.y(x.kg).toFixed(1)).join(' ')}"/>
<circle id=wdot cx="${s.x(n)}" cy="${s.y(w[n].kg)}" r=5 fill="var(--g)" stroke="var(--c)" stroke-width=2 />
<text x="${W.l}" y="${W.h - 6}">${dm(w[0].d)}</text><text x="${W.w - W.r}" y="${W.h - 6}" text-anchor=end>${dm(w[n].d)}</text></svg>`;
}
function wTouch(e) {
  const svg = e.target.closest?.('.wc'); if (!svg) return;
  const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W.w, s = wScale(S.weights);
  let i = 0;
  S.weights.forEach((_, j) => { if (Math.abs(s.x(j) - px) < Math.abs(s.x(i) - px)) i = j; });
  const x = S.weights[i];
  $('#wdot').setAttribute('cx', s.x(i)); $('#wdot').setAttribute('cy', s.y(x.kg));
  $('#tip').textContent = asDate(x.d).toLocaleDateString('de-DE') + ': ' + fmtKg(x.kg) + ' kg';
}
function setWeight(d, kg) {
  S.weights = [...S.weights.filter(w => w.d !== d), { d, kg }].sort((a, b) => a.d < b.d ? -1 : 1);
  if (S.weights[S.weights.length - 1].d === d) S.profile.weight = kg;
}

function vEdit() {
  const e = day().entries.find(x => String(x.id) === editId), n1 = v => Math.round(v * 10) / 10;
  if (!e) { tab = 'today'; return vToday(); }
  const f = (id, l, v) => `<div><label>${l}</label><input id=${id} type=number min=0 step=any inputmode=decimal value="${n1(v)}"></div>`;
  return `<h1>Eintrag ändern</h1><section class=card><label>Name</label><input id=en value="${esc(e.name)}">
<div class=g2>${f('eg', 'Menge (g)', e.g)}<div><label>Mahlzeit</label><select id=em>${MEALS.map((n, i) => `<option value=${i} ${i === e.meal ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
<h3 style="margin-top:20px">Nährwerte pro 100 g</h3>
<div class=g2>${f('ek', 'kcal', e.k)}${f('ep', 'Eiweiß g', e.p)}${f('ec', 'Kohlenh. g', e.c)}${f('ef', 'Fett g', e.f)}</div>
<button class=btn data-act=saveedit>Änderung speichern</button><button class="btn ghost" data-act="tab:today">Abbrechen</button><div id=eerr class=err></div></section>`;
}

function vAdd() {
  return `<h1>Essen hinzufügen</h1>${date === today ? '' : `<p class=lead>Eintrag für ${fmtDay(date)}</p>`}
<div class=chips>${MEALS.map((n, i) => `<button class="pill ${i === meal ? 'sel' : ''}" data-act="meal:${i}">${MICON[i]} ${n}</button>`).join('')}</div>
<button class=photo data-act=cam><span class=pi>📷</span><b>Mahlzeit fotografieren</b><small>KI erkennt Zutaten und schätzt Kalorien</small></button><input id=cam type=file accept="image/*" capture=environment hidden>
<label class="btn ghost">🖼 Foto aus Galerie wählen<input id=cam2 type=file accept="image/*" hidden></label>
<div id=msg class=msg></div>
<section class=card><div class=search><span>🔍</span><input id=q placeholder="Lebensmittel suchen" autocomplete=off></div>
<div id=res></div>
<details><summary>Eigenes Lebensmittel anlegen</summary>
<div class=g2><input id=on placeholder="Name"><input id=ok type=number placeholder="kcal / 100 g">
<input id=op type=number placeholder="Eiweiß g"><input id=oc type=number placeholder="Kohlenh. g"><input id=of type=number placeholder="Fett g"></div>
<button class=btn data-act=own>Hinzufügen</button></details></section>
<section class=card><h3>Deine Auswahl</h3><div id=draft></div></section>`;
}

function drawDraft() {
  const t = totals(draft);
  $('#draft').innerHTML = draft.map((i, n) => `<div class=row><span class=av>${esc(i.name[0] || '?').toUpperCase()}</span><div><span class=nm>${esc(i.name)}</span><small>${Math.round(i.k * i.g / 100)} kcal</small></div>
<input class=gi type=number min=1 max=5000 inputmode=numeric value="${Math.round(i.g)}" data-g="${n}" aria-label="Gramm"><small>g</small><button class=x data-act="rm:${n}" aria-label="Entfernen">×</button></div>`).join('') +
    (draft.length ? `<div class=sum><b>${Math.round(t.k)} kcal</b><small>Eiweiß ${Math.round(t.p)} g · Kohlenh. ${Math.round(t.c)} g · Fett ${Math.round(t.f)} g</small></div><button class=btn data-act=save>Zu ${MEALS[meal]} hinzufügen</button>` : '<div class=empty>Foto machen oder oben suchen.</div>');
}

function vProf() {
  const p = S.profile || { sex: 'm', age: '', height: '', weight: '', act: 1.375, goal: 'lose' };
  const opt = (arr, v) => arr.map(([val, l]) => `<option value="${val}" ${val == v ? 'selected' : ''}>${l}</option>`).join('');
  const g = S.profile ? target(today) : null, pl = plan();
  return `<h1>${S.profile ? 'Profil' : 'Willkommen 👋'}</h1>${S.profile ? '' : '<p class=lead>Trag unten deine Daten ein, dann geht es los.</p>'}
${g ? `<section class=hero><small style="opacity:.8">Dein Ziel heute</small><div class=goal>${g.kcal}<small> kcal</small></div><div class=hs><div><b>${g.p} g</b><small>Eiweiß</small></div><div><b>${g.c} g</b><small>Kohlenh.</small></div><div><b>${g.f} g</b><small>Fett</small></div></div></section>` : ''}
<section class=card><h3>Kalorienziel</h3><label>Woher kommt das Ziel?</label><select id=pan>${opt([['1', 'Ernährungsplan, wie im Dashboard'], ['0', 'Berechnet aus deinen Daten']], pl.an ? '1' : '0')}</select>
<div class=g2><div><label>Schnitt pro Tag (kcal)</label><input id=pk type=number inputmode=numeric value="${pl.kcal}"></div><div><label>Eiweiß mind. (g)</label><input id=pp type=number inputmode=numeric value="${pl.p}"></div></div>
<small class=note>Mo–Do 50 kcal unter dem Schnitt, Fr und So 250 darunter, Sa 700 darüber. In leichten Wochen Sa nur 250 darüber. Training ist eingerechnet. Änderst du den Schnitt, ändere ihn auch im Dashboard unter Etappen, Zielwerte ändern.</small>
<button class=btn data-act=saveplan ${S.profile ? '' : 'hidden'}>Kalorienziel speichern</button><div id=plerr class=err></div></section>
<section class=card><h3>Deine Daten</h3><div class=g2>
<div><label>Geschlecht</label><select id=sex>${opt([['m', 'Männlich'], ['w', 'Weiblich']], p.sex)}</select></div>
<div><label>Alter</label><input id=age type=number inputmode=numeric value="${p.age}"></div>
<div><label>Größe (cm)</label><input id=height type=number inputmode=numeric value="${p.height}"></div>
<div><label>Gewicht (kg)</label><input id=weight type=number step=0.1 inputmode=decimal value="${p.weight}"></div></div>
<label>Aktivität</label><select id=act>${opt(ACT, p.act)}</select>
<label>Ziel</label><select id=goal>${opt(Object.entries(GOAL).map(([k, v]) => [k, v[0]]), p.goal)}</select>
<button class=btn data-act=saveprof>Daten speichern</button><div id=perr class=err></div></section>
<section class=card><h3>Foto-Erkennung (Claude oder OpenAI)</h3>
<input id=key type=password autocomplete=off placeholder="API-Schlüssel (sk-ant-… oder sk-…)" value="${esc(S.key)}">
<small class=note>Bleibt nur auf diesem Handy und geht nur an den Anbieter (Anthropic oder OpenAI).</small>
<button class=btn data-act=savekey>Schlüssel speichern und testen</button><div id=kmsg class=msg></div>
<small class=note>Jedes Gerät und jeder Browser braucht den Schlüssel einmal.</small></section>
<section class=card><h3>Backup</h3><button class=btn data-act=export>Daten exportieren</button>
<label class="btn ghost">Daten importieren<input id=imp type=file accept=".json" hidden></label></section>`;
}

// Bild (Datei oder Kamerabild) auf max. 1024 px verkleinern, spart Tokens und Upload-Zeit.
function toJpeg(src, w, h) {
  const r = Math.min(1, 1024 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * r); c.height = Math.round(h * r);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}
async function shrink(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch { throw new Error('Dieses Bildformat kann der Browser nicht lesen. Bitte ein JPG-Foto nehmen.'); }
  return toJpeg(bmp, bmp.width, bmp.height);
}

// Eigene Kameraansicht: Android-Browser beachten den Wunsch nach der Rückkamera im Datei-Dialog oft nicht.
let cam = null;
const isFront = t => t.getSettings().facingMode === 'user' || /front|user|selfie|vorder/i.test(t.label);
const openCam = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 }, ...v } });
const cams = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
function closeCam() {
  cam?.stream?.getTracks().forEach(t => t.stop());
  cam?.el?.remove(); cam = null;
}
async function useCam(me, stream) {
  if (cam !== me) return stream.getTracks().forEach(t => t.stop()); // inzwischen abgebrochen
  me.stream = stream;
  const v = me.el.querySelector('video');
  const shot = me.el.querySelector('.shot');
  shot.disabled = !v.videoWidth;
  v.onloadeddata = () => { shot.disabled = false; };
  v.srcObject = stream; await v.play().catch(() => {});
}
async function startCam() {
  if (cam) return;
  const el = document.createElement('div'), me = cam = { el, stream: null };
  el.className = 'cam';
  el.innerHTML = '<video playsinline muted autoplay></video><div class=cb><button data-act=camoff>Abbrechen</button><button class=shot data-act=shot disabled aria-label="Foto aufnehmen"></button><button data-act=camswap>Kamera wechseln</button></div>';
  document.body.append(el);
  try {
    let st = await openCam({ facingMode: { ideal: 'environment' } });
    if (isFront(st.getVideoTracks()[0])) {
      const back = (await cams()).find(d => /back|rear|environment|rück/i.test(d.label));
      if (back) { st.getTracks().forEach(t => t.stop()); st = await openCam({ deviceId: { exact: back.deviceId } }); }
    }
    await useCam(me, st);
  } catch (e) {
    if (cam !== me) return;
    closeCam();
    photoMsg(e.name === 'NotAllowedError' ? 'Der Browser darf die Kamera nicht benutzen. Erlaube sie in den Einstellungen dieser Seite.' : 'Die Kamera ließ sich hier nicht öffnen.',
      '<label class="btn ghost" for=cam>Kamera-App des Handys nutzen</label>');
  }
}
async function swapCam() {
  const me = cam; if (!me?.stream) return;
  const now = me.stream.getVideoTracks()[0].getSettings().deviceId, list = await cams();
  if (list.length < 2 || cam !== me) return;
  const next = list[(list.findIndex(d => d.deviceId === now) + 1) % list.length];
  me.stream.getTracks().forEach(t => t.stop());
  try { await useCam(me, await openCam({ deviceId: { exact: next.deviceId } })); }
  catch { closeCam(); photoMsg('Die Kamera ließ sich nicht wechseln. Bitte noch einmal öffnen.'); }
}

const photoMsg = (t, extra = '') => { const m = $('#msg'); if (m) m.innerHTML = `<div class=err>${esc(t)}</div>${extra}`; };
const needKey = () => S.key ? false : (photoMsg('Auf diesem Gerät ist noch kein API-Schlüssel eingetragen.', '<button class="btn ghost" data-act="tab:prof">Schlüssel im Profil eintragen</button>'), true);
let lastPhoto = null;
async function photo(getData) {
  if (needKey()) return;
  $('#msg').innerHTML = '<span class=spin></span> Foto wird analysiert …';
  try {
    lastPhoto = await getData();
    const items = await analyze(lastPhoto);
    lastPhoto = null;
    draft.push(...items);
    if (tab !== 'add') return; // Ergebnis wartet beim nächsten Öffnen unter „Deine Auswahl“
    drawDraft();
    $('#msg').textContent = items.length ? 'Fertig. Prüfe die Mengen unten und passe sie an (Schätzung!).' : 'Kein Essen erkannt.';
  } catch (err) { photoMsg(err.message, lastPhoto ? '<button class="btn ghost" data-act=again>Mit demselben Foto noch einmal versuchen</button>' : ''); }
}

const PROMPT = 'Analysiere das Foto dieser Mahlzeit. Antworte NUR mit einem JSON-Array, ein Objekt pro erkennbarem Bestandteil: ' +
  '{"name":"deutscher Name","g":geschätzte Gramm,"kcal":Gesamt-kcal für diese Menge,"p":Eiweiß g,"c":Kohlenhydrate g,"f":Fett g} (alle Nährwerte als Gesamtwerte der geschätzten Menge). ' +
  'Schätze realistische Portionsgrößen, fasse winzige Zutaten zusammen. Keine Erklärung. Ist kein Essen zu sehen: [].';

// Fehler des Anbieters in verständliche Hinweise übersetzen.
function apiError(status, e) {
  const t = `${e.code || ''} ${e.type || ''} ${e.message || ''}`;
  if (status === 401) return 'Der API-Schlüssel ist ungültig. Bitte im Profil neu eintragen.';
  if (/quota|billing|credit|balance/i.test(t)) return 'Beim Anbieter ist kein Guthaben vorhanden oder dein Limit ist erreicht. Bitte dort Guthaben und Limit prüfen.';
  if (status === 403 || status === 404) return 'Der Schlüssel darf das Foto-Modell nicht nutzen. Bitte beim Anbieter die Rechte des Schlüssels prüfen. (' + (e.message || status) + ')';
  if (status === 429) return 'Zu viele Anfragen. Bitte in einer Minute noch einmal versuchen.';
  if (status >= 500) return 'Der Anbieter ist gerade überlastet. Bitte gleich noch einmal versuchen.';
  return 'Der Anbieter meldet: ' + (e.message || 'Fehler ' + status);
}
// Eine Anfrage an die KI, mit oder ohne Foto. Schlüssel-Präfix entscheidet den Anbieter: sk-ant-… = Claude, sonst OpenAI.
async function ask(text, data) {
  const claude = S.key.startsWith('sk-ant-'), ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 90000);
  const img = !data ? [] : [claude ? { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } } : { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + data } }];
  const messages = [{ role: 'user', content: [...img, { type: 'text', text }] }];
  let r, j;
  try {
    r = await fetch(claude ? 'https://api.anthropic.com/v1/messages' : 'https://api.openai.com/v1/chat/completions', {
      method: 'POST', signal: ctl.signal,
      headers: claude
        ? { 'content-type': 'application/json', 'x-api-key': S.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
        : { 'content-type': 'application/json', authorization: 'Bearer ' + S.key },
      body: JSON.stringify(claude
        ? { model: 'claude-sonnet-5-5', max_tokens: 8000, output_config: { effort: 'low' }, messages }
        : { model: 'gpt-6.1-terra', reasoning_effort: 'low', max_completion_tokens: 4000, messages })
    });
    j = await r.json().catch(() => ({}));
  } catch { throw new Error(ctl.signal.aborted ? 'Der Anbieter hat nicht geantwortet. Bitte noch einmal versuchen.' : 'Keine Verbindung zum Anbieter. Bitte Internet prüfen, auch Werbeblocker können stören.'); }
  finally { clearTimeout(timer); }
  if (!r.ok) throw new Error(apiError(r.status, j.error || {}));
  // Nachdenken zählt zur Antwortlänge: Abgebrochene Antworten klar benennen statt halbes JSON zu lesen.
  const stop = claude ? j.stop_reason : j.choices?.[0]?.finish_reason;
  if (stop === 'max_tokens' || stop === 'length') throw new Error('Antwort war zu lang und wurde abgebrochen. Bitte noch einmal versuchen.');
  if (stop === 'refusal' || stop === 'content_filter') throw new Error('Der Anbieter hat dieses Foto abgelehnt.');
  return claude ? (j.content || []).map(c => c.text || '').join('') : j.choices?.[0]?.message?.content || '';
}
async function analyze(data) {
  const txt = await ask(PROMPT, data);
  const m = txt.match(/\[[\s\S]*\]/);
  if (!m) throw new Error('Antwort nicht lesbar');
  let list;
  try { list = JSON.parse(m[0]); } catch { throw new Error('Antwort nicht lesbar. Bitte noch einmal versuchen.'); }
  return list.filter(i => i.g > 0).map(i => {
    const x = 100 / i.g, p = num(i.p) * x, c = num(i.c) * x, f = num(i.f) * x;
    return { name: String(i.name || 'Unbekannt'), g: +i.g, k: i.kcal == null ? 4 * p + 4 * c + 9 * f : num(i.kcal) * x, p, c, f };
  });
}

let qt, qa;
// Treffer, bei denen alle Suchwörter vorkommen; Wortanfänge zuerst.
function local(list, q, max) {
  const ws = q.toLowerCase().split(/\s+/);
  const rank = n => ws.reduce((a, w) => a + (n.startsWith(w) ? 0 : n.includes(' ' + w) ? 1 : 2), 0);
  return list.map(f => [f, f.name.toLowerCase()]).filter(([, n]) => ws.every(w => n.includes(w)))
    .sort((a, b) => rank(a[1]) - rank(b[1])).slice(0, max).map(x => x[0]);
}
async function online(q, signal) {
  const url = 'https://search.openfoodfacts.org/search?langs=de&page_size=25&fields=product_name,brands,nutriments&q=' + encodeURIComponent(q);
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return ((await r.json()).hits || []).map(h => {
    const n = h.nutriments || {}, k = n['energy-kcal_100g'] ?? (n['energy-kj_100g'] == null ? null : n['energy-kj_100g'] / 4.184);
    const brand = String((Array.isArray(h.brands) ? h.brands[0] : (h.brands || '').split(',')[0]) || '').replace(/^\w\w:/, '');
    return { ok: h.product_name && k != null && k >= 0 && k <= 900, name: h.product_name + (brand ? ' (' + brand + ')' : ''), g: 100, k: num(k), p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g) };
  }).filter(h => h.ok).map(({ ok, ...h }) => h);
}
async function search(q) {
  qa?.abort();
  const own = q ? local(S.favs, q, 5) : [], seen = new Set(own.map(f => f.name));
  resList = own.concat(q ? local(FOODS, q, 8).filter(f => !seen.has(f.name)) : []);
  // Sonderzeichen haben in der Online-Suche eine eigene Bedeutung.
  const oq = q.replace(/[^\p{L}\p{N}%.,]+/gu, ' ').trim();
  if (oq.length < 3) return drawRes();
  drawRes('Suche weitere Produkte …');
  const ctl = qa = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  const load = async () => { const h = await online(oq, ctl.signal); return h.length || !oq.includes(' ') ? h : online(oq.split(' ')[0], ctl.signal); };
  let off, fail = false;
  try { off = await load().catch(async e => { if (ctl.signal.aborted) throw e; await new Promise(r => setTimeout(r, 700)); return load(); }); }
  catch { fail = true; }
  clearTimeout(t);
  if (ctl !== qa || $('#q')?.value.trim() !== q) return; // inzwischen wurde weitergetippt
  if (fail) return drawRes('Online-Suche gerade nicht erreichbar. ' + (resList.length ? 'Oben stehen gespeicherte Lebensmittel.' : 'Du kannst unten ein eigenes Lebensmittel anlegen.'));
  resList.forEach(f => seen.add(f.name));
  resList = resList.concat(off.filter(f => !seen.has(f.name) && seen.add(f.name)).slice(0, 15));
  drawRes(resList.length ? '' : 'Nichts gefunden. Du kannst unten ein eigenes Lebensmittel anlegen.');
}
function drawRes(note) {
  const el = $('#res'); if (!el) return;
  el.innerHTML = resList.map((r, i) => `<div class=row data-act="pick:${i}"><span class=av>${esc(r.name[0] || '?').toUpperCase()}</span><div><span class=nm>${esc(r.name)}</span><small>${Math.round(r.k)} kcal / 100 g</small></div><span class=plus>+</span></div>`).join('') + (note ? `<div class=empty>${note}</div>` : '');
}

function profile() {
  const v = id => +$('#' + id).value;
  const p = { sex: $('#sex').value, age: v('age'), height: v('height'), weight: v('weight'), act: v('act'), goal: $('#goal').value };
  if (!(p.age >= 14 && p.age <= 100 && p.height >= 120 && p.height <= 230 && p.weight >= 30 && p.weight <= 300)) return $('#perr').textContent = 'Bitte gültige Werte eingeben (Alter 14–100, Größe 120–230 cm, Gewicht 30–300 kg).';
  const old = S.profile?.weight;
  S.profile = { ...S.profile, ...p };
  if (p.weight !== old) setWeight(today, p.weight);
  save(); tab = 'today'; render();
}

const acts = {
  day: id => { date = id; render(); },
  addmeal: n => { meal = +n; tab = "add"; render(); },
  meal: n => { meal = +n; document.querySelectorAll(".chips .pill").forEach((b, i) => b.classList.toggle("sel", i === meal)); drawDraft(); },
  tab: a => { tab = S.profile || a === 'prof' ? a : 'prof'; render(); },
  del: id => { const d = day(); d.entries = d.entries.filter(e => e.id != id); save(); render(); },
  edit: id => { editId = id; tab = 'edit'; render(); },
  saveedit: () => {
    const e = day().entries.find(x => String(x.id) === editId), v = id => $('#' + id).value === '' ? NaN : +$('#' + id).value;
    const x = { name: $('#en').value.trim(), g: v('eg'), k: v('ek'), p: v('ep'), c: v('ec'), f: v('ef') };
    if (!e || !x.name || !(x.g > 0) || [x.k, x.p, x.c, x.f].some(n => !(n >= 0))) return $('#eerr').textContent = 'Bitte Name, Menge und Nährwerte ausfüllen.';
    // Unveränderte Felder behalten ihren genauen Wert statt des angezeigten gerundeten.
    for (const n of ['g', 'k', 'p', 'c', 'f']) if (x[n] === Math.round(e[n] * 10) / 10) x[n] = e[n];
    Object.assign(e, x, { meal: +$('#em').value });
    S.favs = S.favs.map(f => f.name === e.name ? { ...f, g: e.g, k: e.k, p: e.p, c: e.c, f: e.f } : f);
    save(); tab = 'today'; render();
  },
  saveweight: () => {
    const d = $('#wd').value, kg = +$('#wk').value;
    if (!d || d > today || !(kg >= 30 && kg <= 300)) return $('#werr').textContent = 'Bitte Datum (nicht in der Zukunft) und Gewicht zwischen 30 und 300 kg eingeben.';
    setWeight(d, Math.round(kg * 10) / 10); save(); render();
  },
  delweight: d => {
    if (!confirm('Diesen Gewichtswert löschen?')) return;
    S.weights = S.weights.filter(w => w.d !== d);
    if (S.weights.length) S.profile.weight = S.weights[S.weights.length - 1].kg;
    save(); render();
  },
  rm: n => { draft.splice(+n, 1); drawDraft(); },
  pick: n => { draft.push({ ...resList[+n] }); drawDraft(); },
  own: () => {
    const v = id => +$('#' + id).value, name = $('#on').value.trim();
    if (!name || !(v('ok') >= 0) || $('#ok').value === '') return alert('Name und kcal angeben.');
    draft.push({ name, g: 100, k: v('ok'), p: v('op'), c: v('oc'), f: v('of') });
    ['on', 'ok', 'op', 'oc', 'of'].forEach(id => $('#' + id).value = ''); drawDraft();
  },
  save: () => {
    const d = day();
    draft.forEach(i => {
      d.entries.push({ ...i, meal, id: Date.now() + Math.random() });
      S.favs = [{ ...i }, ...S.favs.filter(f => f.name !== i.name)].slice(0, 60);
    });
    draft = []; save(); tab = 'today'; render();
  },
  saveprof: profile,
  saveplan: () => {
    const kcal = +$('#pk').value, p = +$('#pp').value;
    if (!(kcal >= 2200 && kcal <= 6000 && p >= 50 && p <= 300)) return $('#plerr').textContent = 'Bitte 2200 bis 6000 kcal und 50 bis 300 g Eiweiß eingeben.';
    S.plan = { stand: PLAN.stand, an: $('#pan').value === '1', kcal: Math.round(kcal), p: Math.round(p) };
    save(); tab = 'today'; render();
  },
  savekey: async () => {
    const k = $('#key').value.replace(/\s/g, ''), out = t => { const m = $('#kmsg'); if (m) m.innerHTML = t; };
    if (k && !/^sk-[\x21-\x7e]+$/.test(k)) return out('<div class=err>Das sieht nicht nach einem API-Schlüssel aus. Er beginnt mit „sk-“.</div>');
    S.key = k; save();
    if (!k) return out('Schlüssel entfernt.');
    out('<span class=spin></span> Gespeichert, Schlüssel wird getestet …');
    try { await ask('Antworte nur mit: OK'); out('✅ Gespeichert. Der Schlüssel funktioniert auf diesem Gerät.'); }
    catch (e) { out('<div class=err>Gespeichert, aber der Test hat nicht geklappt: ' + esc(e.message) + '</div>'); }
  },
  cam: () => { if (needKey()) return; if (navigator.mediaDevices?.getUserMedia) startCam(); else $('#cam').click(); },
  camoff: closeCam,
  camswap: swapCam,
  shot: () => {
    const v = cam?.el.querySelector('video'); if (!v?.videoWidth) return; // Bild ist noch nicht da
    const data = toJpeg(v, v.videoWidth, v.videoHeight);
    closeCam(); photo(() => data);
  },
  again: () => { const d = lastPhoto; if (d) photo(() => d); },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = 'kalorien-backup-' + iso(new Date()) + '.json'; a.click();
  }
};

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const [a, arg] = t.dataset.act.split(':'); acts[a]?.(arg);
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { clearTimeout(qt); const q = e.target.value.trim(); qt = setTimeout(() => search(q), 400); }
  if (e.target.id === 'burned') { day().burned = +e.target.value || 0; save(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'meal') meal = +t.value;
  else if (t.dataset.g != null) { draft[+t.dataset.g].g = Math.max(1, +t.value || 1); drawDraft(); }
  else if (t.id === 'burned') render();
  else if (t.id.startsWith("cam") && t.files[0]) {
    const f = t.files[0];
    photo(() => shrink(f)).finally(() => { t.value = ''; });
  } else if (t.id === 'imp' && t.files[0]) {
    try {
      const j = JSON.parse(await t.files[0].text());
      if (!j.days || !Array.isArray(j.favs)) throw 0;
      if (confirm('Alle aktuellen Daten durch das Backup ersetzen?')) { S = clean({ ...j, key: j.key || S.key }); save(); tab = S.profile ? 'today' : 'prof'; render(); }
    } catch { alert('Ungültige Backup-Datei.'); }
  }
});

document.addEventListener('pointerdown', wTouch);
document.addEventListener('pointermove', wTouch);

// Nach Mitternacht auf den neuen Tag wechseln, auch wenn die App offen oder im Hintergrund war.
function rollover() {
  const now = iso(new Date());
  if (now === today || document.activeElement?.id === 'burned') return;
  if (date === today && !draft.length && tab !== 'edit') date = now; // angefangene Eingaben bleiben beim bisherigen Tag
  today = now;
  if (tab === 'today') render();
}
document.addEventListener('visibilitychange', () => {
  // Kamera nie im Hintergrund laufen lassen. Solange noch die Freigabe-Frage offen ist, nicht abbrechen.
  if (document.hidden) { if (cam?.stream) closeCam(); return; }
  rollover();
  if (tab === 'today' && !draft.length) meal = mealNow();
});
setInterval(rollover, 30000);

render();
window.appBereit = true;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {}); // bittet den Browser, die Daten nicht von selbst zu löschen
