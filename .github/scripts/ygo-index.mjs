// Liste préparée des visuels Yugipedia (galerie de chaque carte, listes officielles des extensions) → data/yp.
// Le site la lit au lieu d'interroger Yugipedia à chaque visite. 50 pages par demande, une demande toutes les 2 s (limite du site : 90 par minute),
// et seulement les pages modifiées depuis la dernière fois. Refus (403 / 429) : on garde ce qui est lu et on s'arrête.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const NC = 512, NS = 64, shard = (s, n) => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % n; };   // même calcul dans index.html (ypShard)
let last = 0, calls = 0, stopped = false;
async function api(p){
  if (stopped) return null;
  for (let t = 0; t < 3; t++){ await wait(Math.max(0, last + 2000 - Date.now())); last = Date.now(); calls++;
    const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...p }) }).catch(() => null);
    if (r && (r.status === 403 || r.status === 429)){ console.log('refus', r.status, (await r.text()).slice(0, 300)); stopped = true; return null; }
    const j = r && r.ok ? await r.json().catch(() => null) : null; if (j && !j.error) return j;
    console.log('erreur', r && r.status, j && JSON.stringify(j.error).slice(0, 200)); await wait(20000); }
  return null;
}
// Demande complète (suites comprises) pour 50 titres ; null si une partie manque
async function full(p){ const out = []; let c = {}; for (;;){ const j = await api({ ...p, ...c }); if (!j) return null; out.push(j); if (!j.continue) return out; c = j.continue; } }
const chunk = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
const load = async (d, n) => Promise.all(Array.from({ length: n }, (_, i) => readFile(`data/yp/${d}/${i}.json`, 'utf8').then(JSON.parse).catch(() => ({}))));
await mkdir('data/yp/c', { recursive: true }); await mkdir('data/yp/s', { recursive: true });
const C = await load('c', NC), S = await load('s', NS), rev = JSON.parse(await readFile('data/yp/rev.json', 'utf8').catch(() => '{}'));
const dec = n => String(n).replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&');
const all = (await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes', { headers: { 'User-Agent': UA } })).json()).data;
const names = [...new Set([...all.map(c => c.name), 'NEYMAR JR'])];   // + cartes absentes de YGOPRODeck (YOWN dans index.html) console.log('cartes', names.length);
const REG = 'EN|NA|EU|AU|FR|FC|DE|IT|SP|PT|JP', isReg = new RegExp(`-(?:${REG})-`);
const path = f => createHash('md5').update(f.replace(/ /g, '_')).digest('hex').slice(0, 2);
const resolve = js => { const m = {}; js.forEach(j => [...(j.query?.normalized || []), ...(j.query?.redirects || [])].forEach(x => { m[x.from] = x.to; })); return t => { for (let i = 0; i < 4 && m[t]; i++) t = m[t]; return t; }; };
// « # » est interdit dans un titre de page (« Jinzo #7 » ouvrait la galerie de Jinzo) : Yugipedia écrit « Jinzo 7 » (29/12/2026)
const T = n => 'Card Gallery:' + n.replace(/\s*#(?=\d)/g, ' '), week = Math.floor(Date.now() / 6048e5) % 4;
// 1. Pages nouvelles ou modifiées
const todo = [], known = names.filter(n => rev[n] !== undefined), fresh = names.filter(n => rev[n] === undefined);
for (const l of chunk(known, 50)){ const js = await full({ titles: l.map(n => T(n)).join('|'), prop: 'info', redirects: '1' }); if (!js) break;
  const go = resolve(js), pg = Object.fromEntries(js.flatMap(j => j.query?.pages || []).map(p => [p.title, p]));
  l.forEach(n => { const p = pg[go(T(n))], r = p && !p.missing ? p.lastrevid : 0; if (r !== Math.abs(rev[n]) || (rev[n] < 0 && shard(n, 4) === week)) todo.push(n); }); }   // négatif : il manquait un scan annoncé, revérifié une fois par mois
todo.push(...fresh); console.log('à lire', todo.length, '(nouvelles', fresh.length + ')');
// 2. Galeries : texte, puis fichiers réellement en ligne
let done = 0;
const save = async () => { await Promise.all(C.map((o, i) => writeFile(`data/yp/c/${i}.json`, JSON.stringify(o)))); await Promise.all(S.map((o, i) => writeFile(`data/yp/s/${i}.json`, JSON.stringify(o)))); await writeFile('data/yp/rev.json', JSON.stringify(rev)); };
for (const l of chunk(todo, 50)){
  const js = await full({ titles: l.map(n => T(n)).join('|'), prop: 'revisions|images', rvprop: 'content|ids', rvslots: 'main', imlimit: '500', redirects: '1' }); if (!js) break;
  const go = resolve(js), pg = {};
  js.flatMap(j => j.query?.pages || []).forEach(p => { const o = pg[p.title] ||= { files: [] }; if (p.missing) o.missing = true; if (p.revisions){ o.text = p.revisions[0].slots.main.content || ''; o.rev = p.revisions[0].revid; } (p.images || []).forEach(i => o.files.push(i.title.replace(/^File:/, ''))); });
  const has = Object.keys(pg).filter(t => pg[t].files.length), gone = new Set();
  if (has.length){ const g = await full({ titles: has.join('|'), generator: 'images', gimlimit: '500', prop: 'info' }); if (!g) break;
    g.flatMap(j => j.query?.pages || []).forEach(p => { if (p.missing && !p.known) gone.add(p.title.replace(/^File:/, '')); }); }
  for (const n of l){ const p = pg[go(T(n))], i = shard(n, NC); if (!p) continue;
    if (p.missing || !p.text){ C[i][n] = 0; rev[n] = 0; continue; }
    const text = p.text.split('{{Card gallery|region=').slice(1).filter(b => new RegExp(`^(?:${REG})\\|\\s*\\n`).test(b))
      .map(b => '{{Card gallery|region=' + b.split('\n}}')[0].split('\n').map(x => x.split('//')[0].trim()).filter(Boolean).join('\n') + '\n}}').join('\n').replace(/region=(\w+)\|\n/g, 'region=$1|\n');
    const want = [...new Set(p.files)].filter(f => isReg.test(f) && !/artwork/i.test(f));
    C[i][n] = { t: text, f: want.filter(f => !gone.has(f)).map(f => path(f) + f) }; rev[n] = want.some(f => gone.has(f)) ? -p.rev : p.rev; }
  done += l.length; if (done % 1000 === 0) console.log(done, 'demandes', calls);
}
await save();
// 3. Listes officielles des extensions (raretés en illustration normale / étendue)
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ocg = new Set(); C.forEach(o => Object.values(o).forEach(g => g && g.t.split('{{Card gallery|region=').forEach(b => { if (/^JP\|/.test(b)) b.split('\n').slice(1).forEach(x => { const a = x.split(';').map(s => s.trim()); if (a.length > 2 && /-JP/i.test(a[0]) && a[1]) ocg.add(a[1]); }); })));
const pages = [...new Set([...all.flatMap(c => (c.card_sets || []).map(s => `Set Card Lists:${dec(s.set_name)} (TCG-EN)`)), ...[...ocg].map(n => `Set Card Lists:${n} (OCG-JP)`)])];
console.log('listes', pages.length);
for (const l of chunk(pages.filter(p => !/[[\]{}|#<>]/.test(p)), 50)){
  const js = await full({ titles: l.join('|'), prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1' }); if (!js) break;
  const go = resolve(js), pg = Object.fromEntries(js.flatMap(j => j.query?.pages || []).filter(p => p.missing || p.revisions).map(p => [p.title, p]));
  for (const t of l){ const p = pg[go(t)]; if (!p) continue; const out = {}, court = []; let defaults = [];
    if (!p.missing) p.revisions[0].slots.main.content.split('\n').forEach(line => {   // même lecture que setArtInfo dans index.html
      if (/^\{\{Set list/i.test(line)){ const m = line.match(/rarities=([^|]*)/); defaults = m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : []; return; }
      const [main, desc = ''] = line.split('//'), a = main.split(';').map(s => s.trim());
      if (a.length === 2 && !/extended art/i.test(desc)) court.push([a[0], defaults]);   // ligne sans rareté : celle de l'en-tête
      if (a.length < 3 || !/^[A-Z0-9]+-[A-Z]{2}\w+$/i.test(a[0])) return;
      const e = out[a[0]] ||= [[], []], rr = a[2] ? a[2].split(',').map(s => s.trim()).filter(Boolean) : defaults;
      rr.forEach(r => e[/extended art/i.test(desc) ? 1 : 0].push(norm(r))); });
    for (const [k, d] of court) if (out[k]) d.forEach(r => out[k][0].push(norm(r)));
    S[shard(t, NS)][t] = out; }
}
await save();
console.log('fini', done, '/', todo.length, 'demandes', calls, stopped ? '(arrêté par un refus)' : '');
