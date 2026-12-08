// CardTrader (API officielle, jeton personnel d'Ivan dans le secret CARDTRADER_TOKEN) :
// correspondance exacte n° produit TCGplayer → n° produit(s) Cardmarket, pour chaque version / rareté.
//   data/ct/pkm/<tranche>.json et data/ct/ygo/<tranche>.json : { "<n° TCGplayer>": [n° Cardmarket…] }
//   Yu-Gi-Oh! : le site passe par data/tcgp (code + rareté → n° TCGplayer) puis par ce fichier
import { writeFile, rm, mkdir } from 'node:fs/promises';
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
for (const [g, game] of Object.entries(G)){
  if (!game){ console.log('jeu introuvable', g); continue; }
  const list = exps.filter(e => e.game_id === game.id); stats[g] = { expansions: list.length, blueprints: 0, linked: 0 };
  let shown = 0;
  for (const e of list){
    const bps = (await get(`/blueprints/export?expansion_id=${e.id}`)) || []; await sleep(120);
    for (const b of bps){
      stats[g].blueprints++;
      const cm = (b.card_market_ids || []).filter(Boolean), tp = b.tcg_player_id ? Number(b.tcg_player_id) : null;
      if (shown < 3 && cm.length){ console.log(g, JSON.stringify({ ...b, editable_properties: undefined, image: undefined })); shown++; }
      if (!cm.length) continue;
      stats[g].linked++;
      if (tp) (out[g][Math.floor(tp / 20000)] ||= {})[tp] = cm;
    }
  }
}
await rm('data/ct', { recursive: true, force: true });
for (const [k, parts] of Object.entries(out)){ await mkdir(`data/ct/${k}`, { recursive: true });
  for (const [b, m] of Object.entries(parts)) await writeFile(`data/ct/${k}/${b}.json`, JSON.stringify(m)); }
await writeFile('data/ct/bilan.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), ...stats }, null, 1));
console.log('bilan', JSON.stringify(stats));
