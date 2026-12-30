// Prix des cartes Pokémon gradées (PSA, CGC, BGS…), d'après PokeInvest : prix médian des ventes conclues, en dollars.
// Clé gratuite d'Ivan dans le secret POKEINVEST_KEY (500 appels par mois, un par carte) : jamais affichée. Mention « Prices by PokeInvest » obligatoire sur la fiche.
// Cartes suivies : internationales à partir de MIN euros (moyenne Cardmarket 7 jours). D'abord celles jamais relevées, de la plus chère à la moins chère, puis les plus anciennes.
//   data/gr/<extension>.json : { <carte>: { d: jour du relevé, b: version de base, f: 1re édition } } ; b et f = { PSA: { "10": [prix $, ventes, jours, dernière vente, 1 si trop peu de ventes] } }
//   data/gr/idx.json : extensions présentes · data/gr/etat.json : appels du mois, cartes sans résultat
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const K = (process.env.POKEINVEST_KEY || '').trim(), MIN = 100, MAX = 500, KEEP = 5, FRESH = 20;   // KEEP : appels gardés en réserve ; FRESH : jours avant de relire une carte
if (!K){ console.log('Secret POKEINVEST_KEY absent'); process.exit(1); }
const load = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };
const now = new Date(), today = now.toISOString().slice(0, 10), month = today.slice(0, 7), GR = new Set(['PSA', 'CGC', 'BGS', 'ACE', 'TAG', 'SGC']);
await mkdir('data/gr', { recursive: true });
const st = await load('data/gr/etat.json', { mois: month, appels: 0, vides: {} }); if (st.mois !== month){ st.mois = month; st.appels = 0; }
const F = await load('data/find/pkm.json'), P = (await load('data/find/pkm-p.json')).p, SRC = await load('data/find/pkm-src.json'), FIX = (await load('data/pkmfix.json', {})).base || {};
const idx = new Set(await load('data/gr/idx.json', [])), D = {}; for (const s of idx) D[s] = await load(`data/gr/${s}.json`, {});
const age = d => (Date.parse(today) - Date.parse(d)) / 864e5, norm = s => String(s).split('/')[0].toUpperCase().replace(/^([A-Z]*)0+(?=\d)/, '$1');
// même numéro : « SWSH101 » et « 101 » (promos) sont admis, « H1 » et « 1 » non quand les deux ont des lettres différentes
const same = (a, b) => { if (!a) return false; const x = norm(a), y = norm(b), l = v => v.replace(/[^A-Z]/g, ''), d = v => v.replace(/\D/g, '').replace(/^0+/, ''); return x === y || (d(x) !== '' && d(x) === d(y) && (!l(x) || !l(y)) && !/^H/.test(x + y)); };
const jobs = [];
F.c.forEach((c, i) => { const s = F.sets[c[0]], id = `${s}-${c[1]}`, p = P[i], have = (D[s] || {})[id], tp = (FIX[id] || [])[1] || (SRC[id] || [])[5];
  if (!tp || !(p >= MIN || (have && p >= MIN * .7))) return;
  const d = have ? have.d : st.vides[id]; if (d && age(d) < FRESH) return;
  jobs.push({ s, id, n: c[1], name: c[2], q: tp, k: 'b', p, d: d || '' });
  });
// 1re édition des anciennes séries (même produit TCGplayer) : identifiant PokeInvest noté au premier relevé
for (const [s, m] of Object.entries(D)) for (const [id, x] of Object.entries(m)) if (x.f1 && (!x.fd || age(x.fd) >= FRESH)) jobs.push({ s, id, q: x.f1, k: 'f', p: 0, d: x.fd || '' });
jobs.sort((a, b) => a.d === b.d ? b.p - a.p : a.d < b.d ? -1 : 1);
const left = MAX - KEEP - st.appels, days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate() - now.getUTCDate() + 1, neu = jobs.filter(j => !j.d).length;
const n = Math.max(0, Math.min(jobs.length, left, Number(process.env.LIMITE) || 1e9, Math.max(neu, Math.ceil(left / days))));
console.log('à relever :', jobs.length, '(jamais lues', neu + ') · appels du mois', st.appels, '· ce passage', n);
let ok = 0, vide = 0; const ecarts = [];
for (const j of jobs.slice(0, n)){
  let r; try { r = await fetch('https://www.pokeinvest.io/api/prices/' + encodeURIComponent(j.q), { headers: { 'X-API-Key': K, 'User-Agent': 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)' } }); } catch (e) { console.log('réseau', j.id); continue; }
  if (r.status === 429 || r.status === 401){ console.log('arrêt, réponse', r.status); break; }
  st.appels++; await new Promise(s => setTimeout(s, 900));
  const x = r.ok ? await r.json().catch(() => null) : null;
  if (!x){ st.vides[j.id] = today; vide++; if (r.status !== 404) console.log(j.id, r.status); continue; }
  const num = (String(x.name).match(/#(\S+)\s*$/) || String(x.name).match(/\s([RGB])\/RGB$/) || [])[1];   // « Mew R/RGB » : pas de #
  if (j.k === 'b' && j.s !== '30th-c' && !same(num, j.n))   /* Collection Classique : numéro d'origine (4/102), produit déjà vérifié */ { ecarts.push(`${j.id} ${j.name} ≠ ${x.name} (${x.set_name})`); st.vides[j.id] = today; if ((D[j.s] || {})[j.id]) delete D[j.s][j.id]; continue; }
  const g = {}; for (const e of x.graded || []){ if (!GR.has(e.grader) || !(e.median_usd > 0)) continue;
    (g[e.grader] ||= {})[e.grade] = [e.median_usd, e.sales, e.window_days, (e.newest_sale || {}).date || '', ...(e.basis === 'last' ? [1] : [])]; }
  const m = D[j.s] ||= {}, f1 = (x.other_printings || []).find(o => /\[1st Edition\]/i.test(o.name));
  if (j.k === 'f'){ m[j.id].f = g; m[j.id].fd = today; }
  else if (!Object.keys(g).length && !f1){ st.vides[j.id] = today; delete m[j.id]; vide++; continue; }
  else { delete st.vides[j.id]; m[j.id] = { ...(m[j.id] || {}), d: today, b: g, ...(f1 ? { f1: f1.pokeinvest_id } : {}) }; }
  ok++;
}
const l = Object.keys(D).filter(s => Object.keys(D[s]).length).sort();
for (const s of l) await writeFile(`data/gr/${s}.json`, '{\n' + Object.entries(D[s]).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(',\n') + '\n}\n');
await writeFile('data/gr/idx.json', JSON.stringify(l)); await writeFile('data/gr/etat.json', JSON.stringify(st) + '\n');
console.log('relevées', ok, '· sans vente gradée', vide, '· écartées (numéro différent)', ecarts.length, '· appels du mois', st.appels); for (const e of ecarts) console.log('  ', e);
