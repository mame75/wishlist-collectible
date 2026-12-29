// Collections à compléter (30/12/2026, idée d'Ivan) → data/arch.json : [[nom anglais, nom français, [n° des cartes]], …], les archétypes Yu-Gi-Oh!.
// Cartes : champ « archetype » de YGOPRODeck (un seul par carte), complété par les cartes dont le nom anglais contient le nom de l'archétype (« Blue-Eyes Toon Dragon » y est rangé dans Toon).
// Noms français : Yugipedia, 50 pages par demande, une demande toutes les 3 s ; refus : on s'arrête en gardant les noms déjà connus.
import { readFile, writeFile } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const all = (await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php', { headers: { 'User-Agent': UA } })).json()).data;
if (!Array.isArray(all) || all.length < 10000) throw new Error('liste YGOPRODeck incomplète');
const A = {}; for (const c of all) if (c.archetype) (A[c.archetype] ||= new Set()).add(c.id);
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); let plus = 0;
for (const [n, s] of Object.entries(A)){ if (n.length < 4) continue;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${esc(n)}($|[^\\p{L}\\p{N}])`, 'u'), more = all.filter(c => !s.has(c.id) && re.test(c.name)).map(c => c.id);
  if (more.length && more.length <= Math.max(2, s.size * .5)){ more.forEach(i => s.add(i)); plus += more.length; } }   // beaucoup plus : simple mot courant (« Fusion »), pas l'archétype
let old = []; try { old = JSON.parse(await readFile('data/arch.json', 'utf8')); } catch {}
const FR = Object.fromEntries(old.map(x => [x[0], x[1]]).filter(x => x[1])), names = Object.keys(A).sort();
const T = names.flatMap(n => [`${n} (archetype)`, `${n} (series)`, n]); let stop = false;
for (let i = 0; i < T.length && !stop; i += 48){ if (i) await wait(3000);
  const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', rvsection: '0', redirects: '1', titles: T.slice(i, i + 48).join('|') }) });
  if (!r.ok){ console.log('refus', r.status); stop = true; break; }
  const j = await r.json(), to = {}, pg = {}; [...(j.query?.normalized || []), ...(j.query?.redirects || [])].forEach(x => { to[x.from] = x.to; });
  (j.query?.pages || []).forEach(p => { pg[p.title] = p.revisions?.[0].slots.main.content || ''; });
  for (const t0 of T.slice(i, i + 48)){ let t = t0; for (let k = 0; k < 4 && to[t]; k++) t = to[t]; const x = pg[t] || ''; if (!/\{\{\s*Infobox\s+(archseries|archetype|series)/i.test(x)) continue;
    const n = t0.replace(/ \((archetype|series)\)$/, ''), m = x.match(/^\s*\|\s*fr_name\s*=[ \t]*(.+)$/im); if (!m || (FR[n] && !/\(archetype\)$/.test(t0))) continue;
    const f = m[1].replace(/<br[\s\S]*/i, '').replace(/<ref[\s\S]*/i, '').replace(/<[^>]+>/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^{}|]*\|([^{}|]*)[^{}]*\}\}/g, '$1').replace(/^["«\s]+|["»\s]+$/g, '').replace(/’/g, "'").trim(); if (f) FR[n] = f; } }
await writeFile('data/arch.json', JSON.stringify(names.map(n => [n, FR[n] && FR[n] !== n ? FR[n] : '', [...A[n]]])));
console.log(names.length, 'archétypes,', Object.keys(FR).length, 'noms français,', plus, 'cartes ajoutées par leur nom');
for (const n of ['Blue-Eyes', 'Dark Magician', 'Sky Striker', 'Elemental HERO', 'Toon', 'Exodia', 'Fusion', 'Chaos']) console.log(n, '|', FR[n] || '', '|', A[n] ? A[n].size : '-');
