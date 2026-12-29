// Cartes japonaises de la page « Recherche » (28/12/2026, demande d'Ivan), étape 1 : ce qui vient d'ailleurs → data/find/jp-src.json
//   s : extensions TCGdex japonaises { id: [nom, nombre officiel, dossier des visuels] } · c : cartes { id: [nom, rareté, types, catégorie, illustrateur, versions, n° de Pokédex, visuels (1 japonais, 2 anglais)] }
//   sp : espèces { n°: [français, japonais] } (PokeAPI) · d : dates de sortie des extensions OCG { nom: date } (Yugipedia) · t : jour de la dernière lecture
// Chaque jour : les nouvelles cartes, et un trentième des autres. Yugipedia : seulement les noms encore inconnus, 50 par demande, une demande toutes les 2 s, arrêt au premier refus.
import { readFile, writeFile, readdir } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms)), day = Math.floor(Date.now() / 864e5);
const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch {} await wait(1500 * (i + 1)); } return undefined; };
const pool = async (l, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); };
const F = 'data/find/jp-src.json', S = JSON.parse(await readFile(F, 'utf8').catch(() => '{}')); for (const k of ['s', 'c', 'sp', 'd', 'dn']) S[k] ||= {};
const h = s => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; }, save = () => writeFile(F, JSON.stringify(S));
// Pokémon
const T = 'https://api.tcgdex.net/v2', POCKET = /^(A\d+[a-z]?|B\d+[a-z]?|P-[A-Z])$/, sid = id => id.slice(0, id.lastIndexOf('-'));
const [ja, en, sets] = await Promise.all([get(`${T}/ja/cards`), get(`${T}/en/cards`), get(`${T}/ja/sets`)]);
if (Array.isArray(ja) && ja.length > 9000 && Array.isArray(en) && Array.isArray(sets)){
  sets.forEach(s => { S.s[s.id] = [s.name, (s.cardCount && s.cardCount.official) || 0, ''] ; });
  ja.forEach(c => { const o = S.s[sid(c.id)], m = String(c.image || '').match(/\/ja\/([^/]+\/[^/]+)\/[^/]+$/); if (o && m) o[2] ||= m[1]; });
  const enI = new Set(en.filter(c => c.image).map(c => c.id)), list = ja.filter(c => !POCKET.test(sid(c.id))), ids = new Set(list.map(c => c.id));
  Object.keys(S.c).forEach(id => { if (!ids.has(id)) delete S.c[id]; });
  const todo = list.filter(c => { const o = S.c[c.id]; return !o || (h(c.id) + day) % 30 === 0; }); let bad = 0, ex = 0; console.log('cartes japonaises', list.length, 'à lire', todo.length);
  await pool(todo, 14, async c => { const d = await get(`${T}/ja/cards/${encodeURIComponent(c.id)}`); if (!d){ bad++; return; } const v = d.variants || {};
    if (ex++ < 3 || (d.pricing && d.pricing.cardmarket && ex < 400 && ex % 100 === 0)) console.log(JSON.stringify(d).slice(0, 900));
    S.c[c.id] = [d.name || c.name, d.rarity || '', (d.types || []).join('/'), d.category || '', d.illustrator || '', (v.normal ? 1 : 0) + (v.holo ? 2 : 0) + (v.reverse ? 4 : 0) + (v.firstEdition ? 8 : 0), d.dexId || [], 0, (d.pricing && d.pricing.cardmarket && d.pricing.cardmarket.idProduct) || 0]; });
  list.forEach(c => { if (S.c[c.id]) S.c[c.id][7] = (c.image ? 1 : 0) + (enI.has(c.id) ? 2 : 0); });
  console.log('non lues', bad, '· images', Object.values(S.c).filter(x => x[7] & 1).length, '· prix TCGdex', Object.values(S.c).filter(x => x[8]).length); await save(); }
else console.log('listes TCGdex incomplètes', ja && ja.length, en && en.length, sets && sets.length);
const need = Array.from({ length: 1025 }, (_, i) => i + 1).filter(d => !S.sp[d]);
await pool(need, 6, async d => { const j = await get(`https://pokeapi.co/api/v2/pokemon-species/${d}`); if (!j) return; const n = l => (j.names.find(x => x.language.name === l) || {}).name; S.sp[d] = [n('fr') || '', n('ja') || n('ja-Hrkt') || '']; });
console.log('espèces', Object.keys(S.sp).length); await save();
// Yu-Gi-Oh! OCG : dates de sortie
const names = new Set(); for (const f of await readdir('data/yp/c')) for (const g of Object.values(JSON.parse(await readFile('data/yp/c/' + f, 'utf8')))) if (g) g.t.split('{{Card gallery|region=').forEach(b => { if (/^JP\|/.test(b)) b.split('\n').slice(1).forEach(x => { const a = x.split(';').map(s => s.trim()); if (a.length > 2 && a[0] && !/^RD\//i.test(a[0]) && !/::(?!RP\s*$)/.test(x) && a[1]) names.add(a[1]); }); });
const MON = 'january february march april may june july august september october november december'.split(' '), p2 = n => String(n).padStart(2, '0');
const iso = t => { t = t.replace(/<!--.*?-->/g, '').replace(/<.*/, '').replace(/[[\]{}]/g, '').trim().toLowerCase(); let m;
  if ((m = t.match(/([a-z]+) (\d{1,2}),? (\d{4})/)) && MON.includes(m[1])) return `${m[3]}-${p2(MON.indexOf(m[1]) + 1)}-${p2(m[2])}`;
  if ((m = t.match(/(\d{1,2}) ([a-z]+),? (\d{4})/)) && MON.includes(m[2])) return `${m[3]}-${p2(MON.indexOf(m[2]) + 1)}-${p2(m[1])}`;
  if ((m = t.match(/([a-z]+),? (\d{4})/)) && MON.includes(m[1])) return `${m[2]}-${p2(MON.indexOf(m[1]) + 1)}`;
  return (t.match(/\b(199\d|20\d\d)\b/) || [''])[0]; };
const ask = [...names].filter(n => !S.d[n] && !/[[\]{}|#<>]/.test(n) && (!S.dn[n] || day - S.dn[n] > 30)); let shown = 0; console.log('extensions OCG', names.size, 'à demander', ask.length);
for (let i = 0; i < ask.length; i += 50){ const l = ask.slice(i, i + 50); if (i) await wait(2000);
  const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: l.join('|') }) }).catch(() => null);
  if (!r || !r.ok){ console.log('refus', r && r.status); break; }
  const j = await r.json(), to = {}, pg = {}; [...(j.query?.normalized || []), ...(j.query?.redirects || [])].forEach(x => { to[x.from] = x.to; });
  (j.query?.pages || []).forEach(p => { pg[p.title] = p.revisions?.[0].slots.main.content || ''; });
  for (const n of l){ let t = n; for (let k = 0; k < 4 && to[t]; k++) t = to[t]; const x = pg[t] || '', D = [...x.matchAll(/^\s*\|\s*(ja|jp|jap|ocg|)[_S]?release_date\s*=\s*(.+)$/gim)].map(m => iso(m[2])).filter(Boolean).sort((a, b) => b.length - a.length)[0];
    if (D) S.d[n] = D; else { S.dn[n] = day; if (shown++ < 15) console.log('sans date :', n, '→', t, x ? (x.match(/^.*release.*$/gim) || [x.slice(0, 120)]).slice(0, 4) : 'page absente'); } } }
console.log('dates', Object.keys(S.d).length, '/', names.size); await save();
