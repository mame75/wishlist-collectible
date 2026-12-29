import { writeFile } from 'node:fs/promises';
// Relevé CardTrader (n° Cardmarket → rareté, numéro, version, extension) : champs publics seulement, aucune réponse brute dans le journal
const T = process.env.CT_TOKEN; if (!T) process.exit(0);
const API = 'https://api.cardtrader.com/api/v2', sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async p => { for (let k = 0; k < 4; k++){ try { const r = await fetch(API + p, { headers: { Authorization: `Bearer ${T}` } }); if (r.status === 429){ await sleep(5000 * (k + 1)); continue; } if (r.ok) return await r.json(); return null; } catch { await sleep(3000); } } return null; };
const gl = await get('/games'), g = (gl.array || gl).find(x => /yu.?gi/i.test(x.name)), ex = (await get('/expansions')).filter(e => e.game_id === g.id), o = {}, x = {}, keys = {};
for (const e of ex){ const b = (await get(`/blueprints/export?expansion_id=${e.id}`)) || []; await sleep(120); let n = 0;
  for (const q of b){ const f = q.fixed_properties || {}; Object.keys(f).forEach(k => { keys[k] = (keys[k] || 0) + 1; }); for (const id of (q.card_market_ids || []).filter(Boolean)){ n++; o[id] = [f.yugioh_rarity || '', f.collector_number || '', q.version || '', e.code || '', q.tcg_player_id ? 1 : 0]; } }
  x[e.code || e.id] = [e.name, b.length, n]; }
await writeFile('data/probe/ctygo.json', JSON.stringify({ o, x })); console.log(ex.length, Object.keys(o).length, JSON.stringify(keys));
