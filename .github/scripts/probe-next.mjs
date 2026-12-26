import { writeFile, mkdir } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const get = async u => { const r = await fetch(u, { headers: { 'User-Agent': UA } }); return r.ok ? r.json() : { status: r.status }; };
const yp = async p => { await wait(2500); const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ format: 'json', formatversion: '2', ...p }) }); return r.ok ? r.json() : { status: r.status }; };
const td = new Date().toISOString().slice(0, 10), out = {};
const g = ((await get('https://tcgcsv.com/tcgplayer/85/groups')).results || []).sort((a, b) => b.publishedOn.localeCompare(a.publishedOn)); out.jp = g.slice(0, 14).map(x => [x.groupId, x.name, x.abbreviation, x.publishedOn]);
out.jpp = {}; for (const x of g.filter(x => x.publishedOn.slice(0, 10) > td)){ const p = (await get(`https://tcgcsv.com/tcgplayer/85/${x.groupId}/products`)).results || []; out.jpp[x.name] = [p.length, p.slice(0, 40).map(y => [y.productId, y.name, y.imageCount, (y.extendedData || []).filter(e => e.name !== 'CardText').map(e => e.name + '=' + e.value).join(';').slice(0, 120)])]; }
out.tja = (await get('https://api.tcgdex.net/v2/ja/sets')).slice(-6);
out.ask = await yp({ action: 'ask', query: '[[Japanese release date::>26 December 2026]]|?Japanese release date|limit=40' });
out.s1 = await yp({ action: 'query', list: 'search', srlimit: '40', srsearch: 'insource:/ja_release_date *= *[A-Za-z]+ [0-9]+, 2027/' });
out.s2 = await yp({ action: 'query', list: 'search', srlimit: '40', srsearch: 'insource:"ja_release_date" insource:2027' });
const t = [...new Set([...((out.s1.query || {}).search || []), ...((out.s2.query || {}).search || [])].map(x => x.title))].slice(0, 30); out.titles = t;
if (t.length) out.pages = ((await yp({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: t.slice(0, 20).join('|') })).query || {}).pages?.map(p => [p.title, String(p.revisions?.[0].slots.main.content).slice(0, 2500)]);
await mkdir('data/probe', { recursive: true }); await writeFile('data/probe/next.json', JSON.stringify(out));
