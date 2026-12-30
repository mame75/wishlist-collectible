// Essai de la clé PokeInvest (secret POKEINVEST_KEY). La clé n'est jamais affichée.
const K = process.env.POKEINVEST_KEY;
if (!K){ console.log('Secret POKEINVEST_KEY absent ou vide'); process.exit(1); }
const clean = s => String(s).split(K).join('***');
async function go(p){
  const r = await fetch('https://www.pokeinvest.io' + p, { headers: { 'X-API-Key': K.trim(), 'User-Agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' } });
  const t = await r.text();
  const h = [...r.headers].filter(([k]) => /limit|remaining|quota|usage|retry/i.test(k)).map(x => x.join('=')).join(' ');
  console.log('\n' + p, '→', r.status, clean(h), t.length, 'octets');
  let j = null; try { j = JSON.parse(t); } catch {}
  if (!r.ok || !j){ console.log(clean(t.slice(0, 200))); return null; }
  return j;
}
const c = await go('/api/prices/517045');
if (c){ const g = (c.graded || []).find(x => x.grader === 'PSA' && String(x.grade) === '10'); console.log(c.name, c.pokeinvest_id, JSON.stringify(g)); }
for (const q of ['?grade=PSA+10']){
  const s = await go('/api/set-prices/celebrations' + q);
  if (s){
    console.log('clés', Object.keys(s).join(', '));
    const a = Object.values(s).find(Array.isArray) || [];
    console.log(a.length, 'cartes'); for (const x of a.slice(0, 2)) console.log(clean(JSON.stringify(x)).slice(0, 900));
    const { cards, ...rest } = s; console.log(clean(JSON.stringify(rest)).slice(0, 800));
  }
}
