// Copie sur le site des images de YGOPRODeck (leur règle : les télécharger une fois et les héberger soi-même, pas de lien direct).
// images/ygo/<2 derniers chiffres>/<id>.webp (400 px de large) et images/ygo/sets/<CODE>.webp. Seules les images absentes sont demandées, une à la fois.
import { execSync, execFileSync } from 'node:child_process';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', H = { headers: { 'User-Agent': UA } };
const wait = ms => new Promise(r => setTimeout(r, ms)), TMP = '/tmp/yg.img';
const MISS = 'images/ygo/absents.json';   // images que YGOPRODeck n'a pas : pas redemandées avant 30 jours
await mkdir('images/ygo/sets', { recursive: true });
const miss = JSON.parse(await readFile(MISS, 'utf8').catch(() => '{}')), old = Date.now() - 30 * 864e5;
const push = msg => { execSync('git add -A images/ygo'); try { execSync('git diff --cached --quiet'); return; } catch {} 
  execSync(`git commit -q -m "${msg}"`); for (let i = 0; i < 4; i++){ try { execSync('git push -q', { stdio: 'pipe' }); return; } catch { execSync('git pull -q --rebase'); } } };
const all = (await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes', H)).json()).data; await wait(1000);
const sets = await (await fetch('https://db.ygoprodeck.com/api/v7/cardsets.php', H)).json();
const todo = [];
for (const s of sets){ const u = s.set_image || `https://images.ygoprodeck.com/images/sets/${s.set_code}.jpg`, n = decodeURIComponent(u.split('/').pop()).replace(/\.\w+$/, '');
  if (/^[\w-]+$/.test(n)) todo.push([u, `images/ygo/sets/${n}.webp`, 360]); }
for (const c of all) for (const i of c.card_images || []) todo.push([`https://images.ygoprodeck.com/images/cards/${i.id}.jpg`, `images/ygo/${String(i.id % 100).padStart(2, '0')}/${i.id}.webp`, 400]);
const seen = new Set(), list = todo.filter(([, f]) => !seen.has(f) && seen.add(f) && !existsSync(f) && !(miss[f] > old));
console.log('à copier :', list.length, '/', seen.size);
let ok = 0, bad = 0;
for (const [u, f, w] of list){
  const r = await fetch(u, H).catch(() => null);
  if (r && r.status === 404){ miss[f] = Date.now(); await wait(150); continue; }
  if (!r || !r.ok){ console.log(r ? r.status : 'réseau', u); if (r && (r.status === 403 || r.status === 429)) break; if (++bad >= 5) break; await wait(5000); continue; }   // refus : on s'arrête, reprise le lendemain
  bad = 0; await writeFile(TMP, Buffer.from(await r.arrayBuffer())); await mkdir(f.replace(/\/[^/]+$/, ''), { recursive: true });
  try { const W = +execFileSync('identify', ['-format', '%w\n', TMP + '[0]']).toString().split('\n')[0];
    execFileSync('cwebp', ['-quiet', '-m', '6', '-q', '60', ...(W > w ? ['-resize', String(w), '0'] : []), TMP, '-o', f]); ok++; } catch (e){ console.log('image illisible', u); miss[f] = Date.now(); }
  if (ok && ok % 3500 === 0){ await writeFile(MISS, JSON.stringify(miss)); push('Images Yu-Gi-Oh! : copie'); console.log(ok); }
  await wait(120);
}
await writeFile(MISS, JSON.stringify(miss)); push('Images Yu-Gi-Oh! : copie');
console.log('copiées :', ok, '· absentes :', Object.keys(miss).length, '·', execSync('du -sh images/ygo').toString().trim());
