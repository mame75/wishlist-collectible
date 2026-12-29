// Total « master set » (toutes les versions) de chaque extension, pour l'afficher sur les tuiles sans avoir à ouvrir l'extension (29/12/2026, signalé par Ivan).
// Ouvre le site dans un navigateur sans écran et laisse le site compter lui-même : même nombre que sur la page de l'extension, sans règle recopiée ici.
// Sites extérieurs coupés : seulement les listes du dépôt. → data/master.json : { ygo: { nom: total }, pkm: { id: total }, jp: { id: total } }
import http from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import path from 'node:path';
const { chromium } = createRequire(process.env.PW || path.resolve('x.js'))('playwright-core');
// Accès aux fonctions du site, ajouté à la volée dans la page servie ici (rien dans le site en ligne)
const HOOK = "window.wlcM = { sets: async k => (k === 'jp' ? jpBlocs ||= await getJpBlocs() : (homeSets ||= await getHomeSets(), k === 'ygo' ? [{ sets: homeSets.ygo }] : homeSets.blocs)).flatMap(b => b.sets), open: (g, x) => { state.master = {}; view = 'explore'; return openSet(g, x); }, get m(){ return state.master || {}; }, get s(){ return search; } };\n";
const T = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript' }, root = path.resolve('.');
const srv = http.createServer(async (q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); try { let b = await readFile(f);
  if (f.endsWith('index.html')){ const a = String(b), h = a.replace('window.wlcDebug = {', HOOK + 'window.wlcDebug = {'); if (h === a) throw console.log('accroche introuvable dans index.html'); b = h; } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, r)); const at = 'http://localhost:' + srv.address().port;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }), OUT = { ygo: {}, pkm: {}, jp: {} }, bad = [], t0 = Date.now(), only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const run = async (kind, part, of) => {
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); await p.route(() => true, r => r.request().url().startsWith(at) && r.request().resourceType() !== 'image' ? r.continue() : r.abort());
  await p.goto(at + '/index.html'); await p.waitForTimeout(4000);
  const l = await p.evaluate(async kind => { if (kind === 'jp') await wlcM.sets('pkm'); window.LX = (await wlcM.sets(kind)).filter((x, i, a) => a.findIndex(y => (y.id || y.name) === (x.id || x.name)) === i); return LX.map(x => [x.id || x.name, x.n || 0]); }, kind);
  for (let i = part; i < l.length; i += of){ const [k, n] = l[i]; if (only && !only.test(k)) continue;
    const r = await p.evaluate(async ([kind, i]) => { const x = LX[i], g = kind === 'ygo' ? 'ygo' : 'pkm', key = g === 'ygo' ? 'ygo:' + x.name : x.id, W = ms => new Promise(r => setTimeout(r, ms)); 
      const go = wlcM.open(g, x); await Promise.race([go, W(40000)]); const end = Date.now() + 40000; let v = 0, same = 0;
      while (Date.now() < end){ const m = wlcM.m[key] || 0, busy = g === 'ygo' ? wlcM.s.ygoLoading || wlcM.s.eaLoading : wlcM.s.pkmBusy; same = m && m === v && !busy ? same + 1 : 0; v = m; if (same >= 3) return v; await W(60); } return 0; }, [kind, i]).catch(e => (bad.push([kind, k, String(e).slice(0, 120)]), 0));
    if (r) OUT[kind][k] = r; else bad.push([kind, k, n]); }
  await p.close(); };
const N = +process.env.N || 3; for (const kind of (process.env.KIND || 'ygo,pkm,jp').split(',')){ const t = Date.now(); await Promise.all([...Array(N).keys()].map(i => run(kind, i, N))); console.log(kind, Object.keys(OUT[kind]).length, 'extensions', Math.round((Date.now() - t) / 1000), 's'); }
await b.close(); srv.close(); console.log('sans total', bad.length, JSON.stringify(bad.slice(0, 60)));
// Une extension sans total cette fois garde celui d'avant ; rien n'est écrit si la moitié manque (panne)
const old = JSON.parse(await readFile('data/master.json', 'utf8').catch(() => '{}')), tot = Object.values(OUT).reduce((n, o) => n + Object.keys(o).length, 0);
if (process.env.TEST) console.log(JSON.stringify(OUT).slice(0, 3000)); else if (tot < 700) { console.log('trop peu :', tot); process.exit(1); }
else { for (const k in OUT) OUT[k] = Object.fromEntries(Object.entries({ ...(old[k] || {}), ...OUT[k] }).sort((a, b) => a[0] < b[0] ? -1 : 1)); await writeFile('data/master.json', JSON.stringify(OUT)); }
