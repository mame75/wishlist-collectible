// Dates de sortie Yu-Gi-Oh! corrigées avec Yugipedia → data/ydates.json (nom en minuscules → « 2012-08-07 », « 2004-12 » ou « 2004 » selon la précision connue).
// Seulement les extensions que YGOPRODeck date mal ou pas du tout. 50 pages par demande, une demande toutes les 2 s ; refus (403 / 429) : on s'arrête sans rien changer.
import { writeFile } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const dec = n => String(n).replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&');
const SKIP = new Set(['yu-gi-oh! advent calendar']);   // page d'un autre calendrier (2011)
const sets = await (await fetch('https://db.ygoprodeck.com/api/v7/cardsets.php', { headers: { 'User-Agent': UA } })).json();
const names = [...new Map([...sets.map(s => [dec(s.set_name), s.tcg_date || '']), ['Invasion of Chaos (25th Anniversary Edition)', '2023-04-20']]).entries()].filter(([n]) => !/[[\]{}|#<>]/.test(n) && !SKIP.has(n.toLowerCase()));
const MON = 'january february march april may june july august september october november december'.split(' ');
const iso = t => { t = t.replace(/<.*/, '').replace(/[[\]{}]/g, '').trim().toLowerCase(); const p = n => String(n).padStart(2, '0'); let m;
  if ((m = t.match(/^([a-z]+) (\d{1,2}),? (\d{4})$/)) && MON.includes(m[1])) return `${m[3]}-${p(MON.indexOf(m[1]) + 1)}-${p(m[2])}`;
  if ((m = t.match(/^(\d{1,2}) ([a-z]+),? (\d{4})$/)) && MON.includes(m[2])) return `${m[3]}-${p(MON.indexOf(m[2]) + 1)}-${p(m[1])}`;
  if ((m = t.match(/^([a-z]+),? (\d{4})$/)) && MON.includes(m[1])) return `${m[2]}-${p(MON.indexOf(m[1]) + 1)}`;
  return /^\d{4}$/.test(t) ? t : ''; };
// Noms français des extensions (29/12/2026, demande d'Ivan) → data/yfr.json : nom anglais → [nom français, préfixe des codes français d'Europe, du Canada]
const FR = {}, keys = {}, clean = t => dec(t.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>[\s\S]*/i, '').replace(/<ref[\s\S]*/i, '').replace(/<[^>]+>/g, '').replace(/\{\{[^{}|]*\|([^{}|]*)[^{}]*\}\}/g, '$1').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/''+/g, '')).replace(/\s+/g, ' ').trim();
// Petites corrections : majuscule, accents oubliés, année perdue ; réédition du 25e anniversaire distinguée de l'extension d'origine
const fixFr = (n, f) => { f = f.replace(/’/g, "'").replace(/\bLegend(e|aires?)\b/g, 'Légend$1').replace(/\blegendaires?\b/gi, m => (m[0] === 'L' ? 'L' : 'l') + 'égendaire' + (/s$/.test(m) ? 's' : '')).replace(/\bTenebres\b/g, 'Ténèbres').replace(/\bDestinee\b/g, 'Destinée')
    .replace(/\bMill[ée]n(aire|ium)\b/g, 'Millén$1').replace(/\bEdition\b/g, 'Édition').replace(/L'Ame\b/g, "L'Âme").replace(/l'Ame\b/g, "l'Âme").replace(/\bL'Eternit[eé]\b/gi, "l'Éternité").replace(/\bL'Heritage\b/g, "L'Héritage").replace(/\bMega-(Tin|Pack)/g, 'Méga-$1').replace(/\bRevolte\b/g, 'Révolte').replace(/\bRevolution\b/g, 'Révolution').replace(/\bMaitre/g, 'Maître').replace(/D[ée]cha[iî]nment/g, 'Déchaînement').replace(/(^|[ '])Eternit[eé]/g, '$1Éternité').replace(/(^|[ '])Etoile/g, '$1Étoile').replace(/\bEvénement/g, 'Événement');
  f = f[0].toUpperCase() + f.slice(1); const y = n.match(/\b(20\d\d)\b/); if (y && !f.includes(y[1])) f += ' ' + y[1];
  return /\(25th Anniversary Edition\)$/.test(n) ? f + ' (25e anniversaire)' : f; };
const out = {}, far = []; let seen = 0;
for (let i = 0; i < names.length; i += 50){ const l = names.slice(i, i + 50); if (i) await wait(2000);
  const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: l.map(x => x[0]).join('|') }) });
  if (!r.ok){ console.log('refus', r.status); process.exit(0); }
  const j = await r.json(), to = {}, pg = {}; [...(j.query?.normalized || []), ...(j.query?.redirects || [])].forEach(x => { to[x.from] = x.to; });
  (j.query?.pages || []).forEach(p => { pg[p.title] = p.revisions?.[0].slots.main.content || ''; });
  for (const [n, base] of l){ let t = n; for (let k = 0; k < 4 && to[t]; k++) t = to[t]; if (!pg[t]) continue; seen++;
    const F = Object.fromEntries([...pg[t].matchAll(/^\s*\|\s*((?:fr|fc)[a-z_]*|[a-z_]*prefix[a-z_]*)\s*=[ \t]*(.*)$/gim)].map(m => [m[1].toLowerCase(), clean(m[2])]).filter(x => x[1]));
    for (const k in F) keys[k] = (keys[k] || 0) + 1;
    const fp = F.fr_prefix || '', cp = F.fc_prefix || F.fr_ca_prefix || '';
    if ((F.fr_name && F.fr_name !== n) || fp || cp) FR[n] = [F.fr_name && F.fr_name !== n ? fixFr(n, F.fr_name) : '', fp, cp];
    const d = Object.fromEntries([...pg[t].matchAll(/^\s*\|\s*(en|na|eu|oc|fr|de|it|sp|pt)_release_date\s*=\s*(.+)$/gim)].map(m => [m[1].toLowerCase(), iso(m[2])]).filter(x => x[1]));
    const y = [d.en, d.na, d.eu, d.oc].filter(Boolean).sort((a, b) => b.length - a.length)[0]; if (!y) continue;   // la plus précise, dans cet ordre
    const same = new Set(Object.values(d)).size === 1, days = Math.abs(Date.parse(y) - Date.parse(base)) / 864e5;
    const near = Object.values(d).some(x => x.length === 10 && Math.abs(Date.parse(x) - Date.parse(base)) < 3 * 864e5);
    const fix = !base || (y.length === 10 ? !near && (days > 31 || same || base.endsWith('-01-01')) : y.length === 7 ? base.slice(0, 7) !== y || base.endsWith('-01') : base.slice(0, 4) !== y || base.endsWith('-01-01'));
    // Règle (29/12/2026, liste de Cardmarket fournie par Ivan), au jour près : depuis 2010, la date européenne (Magnificent Monsters : 3 septembre, le 4 aux États-Unis) ; avant, la première sortie en Europe ou en Amérique
    const day = x => x && x.length === 10, one = [d.en, d.na, d.eu].filter(day).sort()[0], first = one >= '2010' && day(d.eu) ? d.eu : one, v = first && base !== first ? first : fix ? y : '';
    if (first && base && Math.abs(Date.parse(first) - Date.parse(base)) > 7 * 864e5) far.push(`${n} : ${base} → ${first}`);
    if (v) out[n.toLowerCase()] = v; } }
console.log('changées de plus de 7 jours', far.length, '\n' + far.join('\n'));
console.log('pages lues', seen, '/', names.length, '· dates corrigées', Object.keys(out).length);
// Deux extensions au même nom français (Magic Ruler et Spell Ruler) : le nom anglais entre parenthèses
{ const c = {}; for (const v of Object.values(FR)) if (v[0]) c[v[0]] = (c[v[0]] || 0) + 1; for (const [n, v] of Object.entries(FR)) if (c[v[0]] > 1) v[0] += ` (${n})`; }
console.log('champs', JSON.stringify(keys), '· noms français', Object.values(FR).filter(x => x[0]).length);
if (seen > 700) await writeFile('data/yfr.json', JSON.stringify(FR).replace(/\],"/g, '],\n"'));
if (seen > 700) await writeFile('data/ydates.json', JSON.stringify(out, null, 0).replace(/","/g, '",\n"'));
