// Version de chaque liste lue par le site (28/12/2026, accord d'Ivan) → data/ver/find.json et data/ver/jp.json { fichier: empreinte }
// Le site garde les listes sur l'appareil et ne reprend que celles dont l'empreinte a changé (listJson dans index.html).
// Deux fichiers, un par tâche : elles peuvent enregistrer en même temps sans se gêner. Usage : node ver.mjs find | jp
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const L = { find: ['find/pkm', 'find/pkm-p', 'find/pkm-v', 'find/pkm-en', 'find/pkm-t', 'find/ygo', 'find/ygo-p', 'find/ygo-t', 'sets/idx'], jp: ['find/pkj', 'find/pkj-p', 'find/pkj-v', 'find/ygj', 'find/ygj-d', 'find/ygj-p'] };
await mkdir('data/ver', { recursive: true });
for (const k of process.argv.slice(2)){ const o = {}; for (const f of L[k]) o[f] = createHash('sha1').update(await readFile(`data/${f}.json`)).digest('hex').slice(0, 12); await writeFile(`data/ver/${k}.json`, JSON.stringify(o, null, 1)); console.log(k, o); }
