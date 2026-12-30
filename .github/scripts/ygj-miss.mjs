// Cartes des listes officielles japonaises (Yugipedia) absentes de data/find/ygj.json : code, extension, nom, raretés → data/yjmiss.json (31/12/2026). Lu par find-jp.mjs
// 50 pages par demande, une demande toutes les 3 s ; refus : on s'arrête sans rien changer. Jetons laissés de côté (aucune fiche dans la base).
import { readFile, writeFile } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms)), load = async f => JSON.parse(await readFile(f, 'utf8'));
const J = await load('data/find/ygj.json'), D = await load('data/find/ygj-d.json'), today = new Date().toISOString().slice(0, 10), have = new Set(), sets = new Set(), old = JSON.parse(await readFile('data/yjmiss.json', 'utf8').catch(() => '[]')), was = new Set(old.map(x => x[0]));
J.c.forEach(c => c[1].forEach(x => { sets.add(J.sets[x[0]]); have.add(x[1].toUpperCase()); }));
// Toutes les listes officielles (la copie dans data/yp/s en oublie) ; une carte manque si son numéro n'est nulle part dans notre liste
const names = [...sets].filter(n => (D[n] || '') <= today && !/[[\]{}|#<>]/.test(n) && !/promotional card|prize card|subscription bonus/i.test(n)), M = Object.fromEntries(names.map(n => [n, 1]));
const ask = async p => { await wait(3000); const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', ...p }) }); if (!r.ok){ console.log('refus', r.status); process.exit(0); } return r.json(); };
console.log(names.length, 'extensions'); const out = [];
for (let i = 0; i < names.length; i += 50){ const j = await ask({ titles: names.slice(i, i + 50).map(n => `Set Card Lists:${n} (OCG-JP)`).join('|'), prop: 'revisions', rvprop: 'content', rvslots: 'main' });
  for (const p of j.query?.pages || []){ const n = p.title.replace(/^Set Card Lists:(.*) \(OCG-JP\)$/, '$1'), t = p.revisions?.[0].slots.main.content || ''; if (!M[n]) continue; let def = '';
    for (const line of t.split('\n')){ if (/\{\{Set list/i.test(line)){ def = (line.match(/rarities=([^|}]*)/) || [, ''])[1]; continue; } const [a, desc = ''] = line.split('//'), q = a.split(';').map(s => s.trim()); if (q.length < 2 || !/^[A-Z0-9]+-(?:JP)?[A-Z]*\d+$/i.test(q[0]) || (have.has(q[0].toUpperCase()) && !was.has(q[0]))) continue; out.push([q[0], n, q[1], (q[2] || def).split(',').map(s => s.trim()).filter(Boolean), /extended art/i.test(desc) ? 1 : 0]); } } }
// Scans et raretés : galerie de la carte
const base = n => n.replace(/\s*\([^)]*\)$/, ''), T = [...new Set(out.flatMap(x => [x[2], base(x[2])]))].filter(n => !/[{}|#<>[\]]/.test(n)), F = {}, fo = x => [...new Set([...(F[x[2]] || []), ...(F[base(x[2])] || [])])].filter(f => f.includes(`-${x[0].split('-')[0]}-JP-`));
for (let i = 0; i < T.length; i += 50){ let cont = {}; for (let k = 0; k < 25; k++){ const j = await ask({ titles: T.slice(i, i + 50).map(n => `Card Gallery:${n}`).join('|'), prop: 'images', imlimit: '500', ...cont }); for (const p of j.query?.pages || []) (F[p.title.replace(/^Card Gallery:/, '')] ||= []).push(...(p.images || []).map(x => x.title.replace(/^File:/, ''))); if (!j.continue) break; cont = j.continue; } }
const L = out.filter(x => !/^DP\d+-(?:JP)?\d\d$|-JPT\d/.test(x[0]) && !/^Token(?: \(|$)|\bToken$|^Spell Counter/.test(x[2])).map(x => [...x, fo(x)]);
if (L.length < was.size / 2){ console.log('liste trop courte'); process.exit(0); }
await writeFile('data/yjmiss.json', JSON.stringify(L)); console.log('cartes', L.length, 'avec scan', L.filter(x => x[5].length).length);
