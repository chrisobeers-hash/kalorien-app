'use strict';
const $ = s => document.querySelector(s);
const K = 'kalorien-v1';
const MEALS = ['Frühstück', 'Mittagessen', 'Abendessen', 'Snacks'];
const ACT = [[1.2, 'Kaum Bewegung (Bürojob)'], [1.375, 'Leicht aktiv (1–3× Sport/Woche)'], [1.55, 'Mäßig aktiv (3–5× Sport/Woche)'], [1.725, 'Sehr aktiv (6–7× Sport/Woche)']];
const GOAL = { lose: ['Abnehmen', -500], keep: ['Gewicht halten', 0], gain: ['Zunehmen', 300] };

let S = JSON.parse(localStorage.getItem(K) || 'null') || { profile: null, key: '', days: {}, favs: [] };
const save = () => localStorage.setItem(K, JSON.stringify(S));
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let date = iso(new Date()), tab = S.profile ? 'today' : 'prof';
let draft = [], resList = [], meal = new Date().getHours() < 11 ? 0 : new Date().getHours() < 15 ? 1 : new Date().getHours() < 17 ? 3 : 2;

// Mifflin-St-Jeor; Werte in Items sind immer pro 100 g (k=kcal, p/c/f=Eiweiß/Kohlenhydrate/Fett).
function goals(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const kcal = Math.max(1200, Math.round(bmr * p.act + GOAL[p.goal][1]));
  const pr = Math.round(p.weight * (p.goal === 'keep' ? 1.6 : 1.8));
  const f = Math.round(kcal * 0.25 / 9);
  return { kcal, p: pr, f, c: Math.max(0, Math.round((kcal - pr * 4 - f * 9) / 4)) };
}
const totals = items => items.reduce((a, i) => {
  const x = i.g / 100;
  a.k += i.k * x; a.p += i.p * x; a.c += i.c * x; a.f += i.f * x; return a;
}, { k: 0, p: 0, c: 0, f: 0 });
const day = () => S.days[date] || (S.days[date] = { entries: [], burned: 0 });

function render() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.act === 'tab:' + tab));
  $('#view').innerHTML = tab === 'today' ? vToday() : tab === 'add' ? vAdd() : vProf();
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
  const d = S.days[date] || { entries: [], burned: 0 }, g = goals(S.profile), t = totals(d.entries);
  const budget = g.kcal + (+d.burned || 0), left = Math.round(budget - t.k), over = left < 0;
  const todayIso = iso(new Date());
  const strip = [-3, -2, -1, 0, 1, 2, 3].map(o => {
    const x = new Date(date); x.setDate(x.getDate() + o);
    const id = iso(x);
    return `<button class="chip ${o === 0 ? 'sel' : ''} ${id === todayIso ? 'now' : ''}" data-act="day:${id}"><small>${x.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</small><b>${x.getDate()}</b></button>`;
  }).join('');
  const macro = (l, v, m, col) => `<div class=mac><div class=mr style="color:${col}">${ring(v, m, 64, 7, col)}<span>${Math.round(v)}</span></div><b>${l}</b><small>von ${m} g</small></div>`;
  const meals = MEALS.map((n, mi) => {
    const es = d.entries.filter(e => e.meal === mi);
    return `<section class=card><div class=mh><span class=ic>${MICON[mi]}</span><div><b>${n}</b><small>${es.length ? Math.round(totals(es).k) + ' kcal' : 'Noch leer'}</small></div><button class=plus data-act="addmeal:${mi}" aria-label="${n} hinzufügen">+</button></div>` +
      es.map(e => `<div class=row><span class=av>${esc(e.name[0] || '?').toUpperCase()}</span><div><span class=nm>${esc(e.name)}</span><small>${Math.round(e.g)} g</small></div><b class=kc>${Math.round(e.k * e.g / 100)}</b><button class=x data-act="del:${e.id}" aria-label="Löschen">×</button></div>`).join('') + '</section>';
  }).join('');
  return `<div class=strip>${strip}</div>
<section class=hero><div class=hr style="color:#fff">${ring(t.k, budget, 176, 14, over ? '#ffb4a8' : '#fff')}<div class=hc><b>${Math.abs(left)}</b><small>kcal ${over ? 'drüber' : 'übrig'}</small></div></div>
<div class=hs><div><b>${Math.round(t.k)}</b><small>Gegessen</small></div><div><b>${g.kcal}</b><small>Ziel</small></div>
<div><input id=burned type=number min=0 max=5000 inputmode=numeric value="${d.burned || ''}" placeholder="0" aria-label="Aktivität in kcal"><small>Aktivität</small></div></div></section>
<section class="card macros">${macro('Eiweiß', t.p, g.p, '#4f8cff')}${macro('Kohlenhydrate', t.c, g.c, '#ffb020')}${macro('Fett', t.f, g.f, '#ff6b8a')}</section>
${meals}`;
}

function vAdd() {
  return `<h1>Essen hinzufügen</h1>
<div class=chips>${MEALS.map((n, i) => `<button class="pill ${i === meal ? 'sel' : ''}" data-act="meal:${i}">${MICON[i]} ${n}</button>`).join('')}</div>
<label class=photo><span class=pi>📷</span><b>Mahlzeit fotografieren</b><small>KI erkennt Zutaten und schätzt Kalorien</small><input id=cam type=file accept="image/*" capture=environment hidden></label>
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
  const g = S.profile ? goals(S.profile) : null;
  return `<h1>${S.profile ? 'Profil' : 'Willkommen 👋'}</h1>${S.profile ? '' : '<p class=lead>Zwei Minuten Einrichtung, dann berechne ich dein persönliches Tagesziel.</p>'}
${g ? `<section class=hero><small style="opacity:.8">Dein Tagesziel</small><div class=goal>${g.kcal}<small> kcal</small></div><div class=hs><div><b>${g.p} g</b><small>Eiweiß</small></div><div><b>${g.c} g</b><small>Kohlenh.</small></div><div><b>${g.f} g</b><small>Fett</small></div></div></section>` : ''}
<section class=card><h3>Deine Daten</h3><div class=g2>
<div><label>Geschlecht</label><select id=sex>${opt([['m', 'Männlich'], ['w', 'Weiblich']], p.sex)}</select></div>
<div><label>Alter</label><input id=age type=number inputmode=numeric value="${p.age}"></div>
<div><label>Größe (cm)</label><input id=height type=number inputmode=numeric value="${p.height}"></div>
<div><label>Gewicht (kg)</label><input id=weight type=number step=0.1 inputmode=decimal value="${p.weight}"></div></div>
<label>Aktivität</label><select id=act>${opt(ACT, p.act)}</select>
<label>Ziel</label><select id=goal>${opt(Object.entries(GOAL).map(([k, v]) => [k, v[0]]), p.goal)}</select>
<button class=btn data-act=saveprof>Speichern und Ziel berechnen</button><div id=perr class=err></div></section>
<section class=card><h3>Foto-Erkennung (Claude oder OpenAI)</h3>
<input id=key type=password autocomplete=off placeholder="API-Schlüssel (sk-ant-… oder sk-…)" value="${esc(S.key)}">
<small class=note>Bleibt nur auf diesem Handy und geht nur an den Anbieter (Anthropic oder OpenAI).</small>
<button class=btn data-act=savekey>Schlüssel speichern</button></section>
<section class=card><h3>Backup</h3><button class=btn data-act=export>Daten exportieren</button>
<label class="btn ghost">Daten importieren<input id=imp type=file accept=".json" hidden></label></section>`;
}

// Foto auf max. 1024 px verkleinern, spart Tokens und Upload-Zeit.
async function shrink(file) {
  const bmp = await createImageBitmap(file), r = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}

const PROMPT = 'Analysiere das Foto dieser Mahlzeit. Antworte NUR mit einem JSON-Array, ein Objekt pro erkennbarem Bestandteil: ' +
  '{"name":"deutscher Name","g":geschätzte Gramm,"kcal":Gesamt-kcal für diese Menge,"p":Eiweiß g,"c":Kohlenhydrate g,"f":Fett g} (alle Nährwerte als Gesamtwerte der geschätzten Menge). ' +
  'Schätze realistische Portionsgrößen, fasse winzige Zutaten zusammen. Keine Erklärung. Ist kein Essen zu sehen: [].';

async function analyze(file) {
  const data = await shrink(file);
  // Schlüssel-Präfix entscheidet den Anbieter: sk-ant-… = Claude, sonst OpenAI.
  const claude = S.key.startsWith('sk-ant-');
  const r = await fetch(claude ? 'https://api.anthropic.com/v1/messages' : 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: claude
      ? { 'content-type': 'application/json', 'x-api-key': S.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
      : { 'content-type': 'application/json', authorization: 'Bearer ' + S.key },
    body: JSON.stringify(claude
      ? { model: 'claude-sonnet-5-5', max_tokens: 1500, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: PROMPT }] }] }
      : { model: 'gpt-6.1-terra', reasoning_effort: 'low', max_completion_tokens: 4000, messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + data } }, { type: 'text', text: PROMPT }] }] })
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error?.message || 'HTTP ' + r.status);
  const j = await r.json();
  const txt = claude ? j.content.map(c => c.text || '').join('') : j.choices[0].message.content || '';
  const m = txt.match(/\[[\s\S]*\]/);
  if (!m) throw new Error('Antwort nicht lesbar');
  return JSON.parse(m[0]).filter(i => i.g > 0).map(i => ({ name: String(i.name), g: +i.g, k: i.kcal / i.g * 100, p: i.p / i.g * 100, c: i.c / i.g * 100, f: i.f / i.g * 100 }));
}

let qt;
async function search(q) {
  const low = q.toLowerCase();
  resList = S.favs.filter(f => f.name.toLowerCase().includes(low)).slice(0, 5);
  drawRes(q.length > 2 ? 'Suche läuft …' : '');
  if (q.length < 3) return;
  try {
    const r = await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=15&fields=product_name,brands,nutriments&search_terms=' + encodeURIComponent(q));
    const off = (await r.json()).products.filter(p => p.product_name && p.nutriments?.['energy-kcal_100g'] != null).map(p => ({
      name: p.product_name + (p.brands ? ' (' + p.brands.split(',')[0] + ')' : ''), g: 100,
      k: +p.nutriments['energy-kcal_100g'], p: +p.nutriments.proteins_100g || 0, c: +p.nutriments.carbohydrates_100g || 0, f: +p.nutriments.fat_100g || 0
    }));
    if ($('#q')?.value === q) { resList = resList.concat(off); drawRes(); }
  } catch { drawRes('Online-Suche nicht erreichbar, nur Verlauf.'); }
}
function drawRes(note) {
  const el = $('#res'); if (!el) return;
  el.innerHTML = resList.map((r, i) => `<div class=row data-act="pick:${i}"><span class=av>${esc(r.name[0] || '?').toUpperCase()}</span><div><span class=nm>${esc(r.name)}</span><small>${Math.round(r.k)} kcal / 100 g</small></div><span class=plus>+</span></div>`).join('') + (note ? `<div class=empty>${note}</div>` : '');
}

function profile() {
  const v = id => +$('#' + id).value;
  const p = { sex: $('#sex').value, age: v('age'), height: v('height'), weight: v('weight'), act: v('act'), goal: $('#goal').value };
  if (!(p.age >= 14 && p.age <= 100 && p.height >= 120 && p.height <= 230 && p.weight >= 30 && p.weight <= 300)) return $('#perr').textContent = 'Bitte gültige Werte eingeben (Alter 14–100, Größe 120–230 cm, Gewicht 30–300 kg).';
  S.profile = p; save(); tab = 'today'; render();
}

const acts = {
  day: id => { date = id; render(); },
  addmeal: n => { meal = +n; tab = "add"; render(); },
  meal: n => { meal = +n; document.querySelectorAll(".chips .pill").forEach((b, i) => b.classList.toggle("sel", i === meal)); drawDraft(); },
  tab: a => { tab = S.profile || a === 'prof' ? a : 'prof'; render(); },
  del: id => { const d = day(); d.entries = d.entries.filter(e => e.id != id); save(); render(); },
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
  savekey: () => { S.key = $('#key').value.trim(); save(); alert('Gespeichert.'); },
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
    const msg = $('#msg');
    if (!S.key) return msg.innerHTML = '<span class=err>Bitte zuerst im Profil den API-Schlüssel eintragen.</span>';
    msg.innerHTML = '<span class=spin></span> Foto wird analysiert …';
    try {
      const items = await analyze(t.files[0]);
      draft.push(...items); drawDraft();
      msg.textContent = items.length ? 'Fertig. Prüfe die Mengen unten und passe sie an (Schätzung!).' : 'Kein Essen erkannt.';
    } catch (err) { msg.innerHTML = '<span class=err>Fehler: ' + esc(err.message) + '</span>'; }
    t.value = '';
  } else if (t.id === 'imp' && t.files[0]) {
    try {
      const j = JSON.parse(await t.files[0].text());
      if (!j.days || !Array.isArray(j.favs)) throw 0;
      if (confirm('Alle aktuellen Daten durch das Backup ersetzen?')) { S = j; save(); tab = S.profile ? 'today' : 'prof'; render(); }
    } catch { alert('Ungültige Backup-Datei.'); }
  }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
