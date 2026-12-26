import { writeFile, mkdir } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const yp = async p => { await wait(2500); const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ format: 'json', formatversion: '2', ...p }) }); return r.ok ? r.json() : { status: r.status }; };
const T = ['Pride and Soul', 'Rarity Collection: Climax Scene Edition', 'Revolution Pack: Searching for the Soul', 'Heroic Spectacle', 'The God of Osiris Pack', 'Shaman Bandit of the Ensemble', 'Blitzclique Duel Set', 'Pride and Soul +1 Expansion Pack'];
const c = async t => ((await yp({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: t.join('|') })).query || {}).pages?.map(p => [p.title, String(p.revisions?.[0].slots.main.content).slice(0, 6000)]);
const out = { p: await c(T), l: await c(T.map(t => `Set Card Lists:${t} (OCG-JP)`)) }, im = [...JSON.stringify(out.p).matchAll(/image\s*=\s*([^|\\]+?\.(?:png|jpg))/g)].map(m => 'File:' + m[1].trim());
out.im = im.length ? await yp({ action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '500', titles: im.join('|') }) : null;
await mkdir('data/probe', { recursive: true }); await writeFile('data/probe/next.json', JSON.stringify(out));
