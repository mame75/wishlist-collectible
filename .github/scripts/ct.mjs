// CardTrader (API officielle, jeton personnel d'Ivan dans le secret CARDTRADER_TOKEN) :
// correspondance exacte n° produit TCGplayer → n° produit(s) Cardmarket, pour chaque version / rareté.
//   data/ct/pkm/<tranche>.json et data/ct/ygo/<tranche>.json : { "<n° TCGplayer>": [n° Cardmarket…] }
//   Yu-Gi-Oh! : le site passe par data/tcgp (code + rareté → n° TCGplayer) puis par ce fichier
import { writeFile, rm, mkdir, readFile } from 'node:fs/promises';
const T = process.env.CT_TOKEN;
if (!T){ console.log('Pas de jeton CardTrader (secret CARDTRADER_TOKEN) : rien à faire'); process.exit(0); }
const H = { Authorization: `Bearer ${T}` }, API = 'https://api.cardtrader.com/api/v2';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async p => { for (let k = 0; k < 4; k++){ try { const r = await fetch(API + p, { headers: H });
  if (r.status === 429){ await sleep(5000 * (k + 1)); continue; } if (r.ok) return await r.json(); console.log(p, r.status); return null; } catch (e) { await sleep(3000); } } return null; };
// (pas d’appel /info : le journal des tâches est public et /info renvoie le secret de l’application)
const games = (await get('/games')) || []; console.log('jeux', JSON.stringify((games.array || games).map(g => [g.id, g.name]).slice(0, 20)));
const gl = games.array || games;
const G = { pkm: gl.find(g => /pok/i.test(g.name)), ygo: gl.find(g => /yu.?gi/i.test(g.name)) };
const exps = (await get('/expansions')) || [];
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const out = { pkm: {}, ygo: {} }, stats = {};
// Pokémon : fiche CardTrader de chaque produit Cardmarket (extension, numéro, rareté, visuel) pour les métacartes
const info = new Map();
// Visuels par extension et numéro (pour les cartes japonaises sans image chez TCGdex) : ctExp[id extension] = { name, code, cards: { n: url } }
const ctExp = {};
// Cartes japonaises relevées sur Dex sans photo TCGplayer : n° de fiche CardTrader (data/dexjp/ctneed.json) → visuel (data/dexjp/ctimg.json)
const DEXNEED = JSON.parse(await readFile('data/dexjp/ctneed.json', 'utf8').catch(() => '{}')), dexImg = {};
// Contrôle des raretés des cartes relevées sur Dex : rareté CardTrader de la même carte (par n° TCGplayer ou fiche CardTrader) → data/dexjp/ctrar.json
const DEXTP = {}, dexRar = {};
{ const { readdir } = await import('node:fs/promises');
  for (const f of await readdir('data/dexjp/c').catch(() => [])){ const k = f.replace(/\.json$/, ''); const rows = JSON.parse(await readFile('data/dexjp/c/' + f, 'utf8'));
    for (const r of rows) if (r[4]) DEXTP[r[4]] = k + '|' + r[0]; } }
const SPECIAL_V = /reverse|ball|stamp|staff|prerelease|jumbo|oversized|metal|error|misprint/i;
const imgOf = b => { const u = b.image_url || (b.image && ((b.image.show && b.image.show.url) || b.image.url)) || ''; return u && u.startsWith('/') ? 'https://www.cardtrader.com' + u : u; };
for (const [g, game] of Object.entries(G)){
  if (!game){ console.log('jeu introuvable', g); continue; }
  const list = exps.filter(e => e.game_id === game.id); stats[g] = { expansions: list.length, blueprints: 0, linked: 0 };
  let shown = 0;
  for (const e of list){
    const bps = (await get(`/blueprints/export?expansion_id=${e.id}`)) || []; await sleep(120);
    for (const b of bps){
      stats[g].blueprints++;
      if (g === 'pkm'){ const ref = DEXNEED[b.id] || (b.tcg_player_id && DEXTP[Number(b.tcg_player_id)]); const r = (b.fixed_properties || {}).pokemon_rarity;
        if (ref && r){ const [k, n] = ref.split('|'); ((dexRar[k] ||= {})[n] ||= []).includes(r) || dexRar[k][n].push(r); } }
      if (g === 'pkm' && DEXNEED[b.id]){ const im = imgOf(b); if (im){ const [k, n] = DEXNEED[b.id].split('|'); (dexImg[k] ||= {})[n] = im.replace('/preview_', '/show_'); } }
      const cm = (b.card_market_ids || []).filter(Boolean), tp = b.tcg_player_id ? Number(b.tcg_player_id) : null;
      if (shown < 3 && cm.length){ console.log(g, JSON.stringify({ ...b, editable_properties: undefined, image: undefined })); shown++; }
      if (!cm.length) continue;
      stats[g].linked++;
      if (tp) (out[g][Math.floor(tp / 20000)] ||= {})[tp] = cm;
      if (g === 'pkm'){ const fp0 = b.fixed_properties || {}, n0 = parseInt(String(fp0.collector_number || '').split('/')[0].replace(/^[A-Za-z]+\s*/, ''), 10), im0 = imgOf(b);
        if (n0 && im0){ const x = (ctExp[e.id] ||= { name: e.name || '', code: e.code || '', cards: {}, alt: {} });
          if (!SPECIAL_V.test(String(b.version || ''))){ if (!x.cards[n0]) x.cards[n0] = im0; } else if (!x.alt[n0]) x.alt[n0] = im0; } }
      if (g === 'pkm'){ const fp = b.fixed_properties || {};
        for (const id of cm) if (!info.has(id)) info.set(id, [e.name || '', e.code || '', fp.collector_number || '', imgOf(b), fp.pokemon_rarity || '', tp || null, b.version || '']); }
    }
  }
}
await mkdir('data/dexjp', { recursive: true });
await writeFile('data/dexjp/ctimg.json', JSON.stringify(dexImg));
await writeFile('data/dexjp/ctrar.json', JSON.stringify(dexRar));
stats.dexImg = Object.values(dexImg).reduce((t, m) => t + Object.keys(m).length, 0);
await rm('data/ct', { recursive: true, force: true });
for (const [k, parts] of Object.entries(out)){ await mkdir(`data/ct/${k}`, { recursive: true });
  for (const [b, m] of Object.entries(parts)) await writeFile(`data/ct/${k}/${b}.json`, JSON.stringify(m)); }
// Métacartes Cardmarket (catalogue public) : toutes les versions d'une même carte (même nom, même texte), comme le compte Cardmarket
//   data/ct/meta/<tranche du n° produit>.json { "<n° produit>": <n° métacarte> }
//   data/ct/mc/<tranche du n° métacarte>.json { "<n° métacarte>": [[n° produit, extension, sigle, numéro, visuel, rareté, n° TCGplayer, version]…] }
{
  let pl = [];
  for (let k = 0; k < 3 && !pl.length; k++){ try { const r = await fetch('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json'); if (r.ok) pl = (await r.json()).products || []; } catch {} if (!pl.length) await sleep(3000); }
  const byMeta = new Map();
  for (const p of pl) if (p.idMetacard){ if (!byMeta.has(p.idMetacard)) byMeta.set(p.idMetacard, []); byMeta.get(p.idMetacard).push(p); }
  // Produit sans fiche CardTrader : nom de son extension Cardmarket d'après les autres produits de la même extension
  const expName = new Map();
  for (const p of pl){ const i = info.get(p.idProduct); if (i && i[0] && !expName.has(p.idExpansion)) expName.set(p.idExpansion, [i[0], i[1]]); }
  const meta = {}, mc = {}; let nm = 0;
  for (const [m, list] of byMeta){
    if (list.length < 2) continue; nm++;
    for (const p of list) (meta[Math.floor(p.idProduct / 20000)] ||= {})[p.idProduct] = m;
    (mc[Math.floor(m / 5000)] ||= {})[m] = list.sort((a, b) => a.idProduct - b.idProduct).map(p => [p.idProduct, ...(info.get(p.idProduct) || [...(expName.get(p.idExpansion) || ['', '']), '', '', '', null, ''])]);
  }
  for (const [d, parts] of [['meta', meta], ['mc', mc]]){ await mkdir(`data/ct/${d}`, { recursive: true });
    for (const [b, m] of Object.entries(parts)) await writeFile(`data/ct/${d}/${b}.json`, JSON.stringify(m)); }
  stats.meta = { products: pl.length, metacards: nm, withInfo: [...info.keys()].length };
}
// Extensions japonaises de TCGdex (data/jpsetlist.json : id → [sigle, nom anglais, …]) ↔ extensions CardTrader, par nom
// (« … JP » / « Japanese » retirés ; une extension marquée japonaise passe avant celle du même nom sans marque)
{
  const JPL = JSON.parse(await readFile('data/jpsetlist.json', 'utf8').catch(() => '{}'));
  const nk = s => norm(String(s || '').replace(/\s*\(?(japanese|jp)\)?\s*$/i, ''));
  const want = {}; for (const [sid, v] of Object.entries(JPL)) if (v[1]) (want[nk(v[1])] ||= []).push(sid);
  const jpMark = x => /\bjp\b|japan/i.test(x.name) || Object.values(x.cards).slice(0, 5).some(u => /-jp-|_jp_|japanese/i.test(u));
  // Noms CardTrader différents du nom anglais TCGdex, et noms partagés avec une extension internationale (Shining Legends : /73 = anglaise)
  const ALIAS = { strengthexpansionpackshininglegends: ['SM3p'], '30thcelebration': ['M6a'], highclasspackgxultrashiny: ['SM8b'], advexpansionpack: ['ADV1'] };
  const NOT_JP = new Set(['shininglegends', 'blackbolt', 'whiteflare']);
  const pick = {};
  for (const x of Object.values(ctExp)){
    const k = nk(x.name), sids = jpMark(x) && ALIAS[k] ? ALIAS[k] : NOT_JP.has(k) && !jpMark(x) ? null : want[k]; if (!sids) continue;
    for (const sid of sids){ const cur = pick[sid]; if (!cur || (jpMark(x) && !jpMark(cur)) || (ALIAS[k] && jpMark(x))) pick[sid] = x; }
  }
  await rm('data/jpimg/ct', { recursive: true, force: true }); await mkdir('data/jpimg/ct', { recursive: true });
  const rep = {};
  for (const [sid, x] of Object.entries(pick)){ const cards = { ...x.alt, ...x.cards }; await writeFile(`data/jpimg/ct/${encodeURIComponent(sid)}.json`, JSON.stringify(cards)); rep[sid] = [x.name, x.code, Object.keys(cards).length, jpMark(x) ? 'jp' : '?']; }
  await writeFile('data/jpimg/ct-bilan.json', JSON.stringify(rep, null, 1));
  const used = new Set(Object.values(pick)); await writeFile('data/jpimg/ct-libres.json', JSON.stringify(Object.entries(ctExp).filter(([, x]) => !used.has(x)).map(([id, x]) => [id, x.name, x.code, Object.keys(x.cards).length, jpMark(x) ? 'jp' : ''])));
  stats.jpimg = Object.keys(pick).length;
}
await writeFile('data/ct/bilan.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), ...stats }, null, 1));
console.log('bilan', JSON.stringify(stats));
