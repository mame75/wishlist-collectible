// Essai : comment Yugipedia écrit les noms avec « # » (Jinzo #7…)
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', n = ['Jinzo', 'M-Warrior', 'Morphing Jar', 'Steel Ogre Grotto', 'Fiend Reflection', 'Darkfire Soldier'], d = [7, 1, 2, 1, 2, 1];
const t = n.flatMap((x, i) => [' ' + d[i], ' -' + d[i], ' - ' + d[i], ' No. ' + d[i], ' (' + d[i] + ')', '-' + d[i]].map(s => 'Card Gallery:' + x + s));
const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'info', redirects: '1', titles: t.join('|') }) });
const q = (await r.json()).query; console.log(r.status, 'pages', q.pages.filter(p => !p.missing).map(p => p.title).join(' | '), 'redirections', JSON.stringify(q.redirects || []));
