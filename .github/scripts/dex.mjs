// Logos d'extensions manquants (Dex, static.dextcg.com) → data/logo/<id TCGdex>.png
import { writeFile, readFile, mkdir } from 'node:fs/promises';
const BASE = 'https://static.dextcg.com/content/sets/logos/';
const MAP = { mep: ['mep'], mee: ['mee'], sve: ['uen23'], 'swsh12.5gg': ['swsh12pt5gg'], swsh12tg: ['swsh12tg'], swsh11tg: ['swsh11tg'], swsh10tg: ['swsh10tg'],
  swsh9tg: ['swsh9tg'], cel25cc: ['cel25c', 'cel25cc'], 'swsh4.5sv': ['swsh45sv'], sma: ['sma'], smp: ['smp'], xya: ['xya'], xyp: ['xyp'], rc: ['g1rc', 'rc'],
  bwp: ['bwp'], hgssp: ['hsp'], dpp: ['dpp'], exu: ['exu'], wp: ['wp'], basep: ['basep'], base1: ['base1'], '2023sv': ['mcd23'], '2022swsh': ['mcd22'],
  'tk-sm-l': ['tk10a'], 'tk-sm-r': ['tk10b'], 'tk-xy-su': ['tk9b'], 'tk-xy-p': ['tk9a'], 'tk-xy-latio': ['tk8a'], 'tk-xy-latia': ['tk8b'], 'tk-xy-b': ['tk7a'],
  'tk-xy-w': ['tk7b'], 'tk-xy-sy': ['tk6b'], 'tk-xy-n': ['tk6a'], 'tk-bw-z': ['tk5a'], 'tk-bw-e': ['tk5b'], 'tk-hs-r': ['tk4b'], 'tk-hs-g': ['tk4a'],
  'tk-dp-l': ['tk3b'], 'tk-dp-m': ['tk3a'], 'tk-ex-p': ['tk2a'], 'tk-ex-m': ['tk2b'], 'tk-ex-latio': ['tk1b'], 'tk-ex-latia': ['tk1a'],
  pop9: ['pop9'], pop7: ['pop7'], pop4: ['pop4'], pop3: ['pop3'], pop2: ['pop2'], pop1: ['pop1'], np: ['np'], jumbo: ['jumbo'] };
const logo = JSON.parse(await readFile('data/logo.json', 'utf8'));
await mkdir('data/logo', { recursive: true });
const ok = [], ko = [];
for (const [id, cands] of Object.entries(MAP)){
  let done = false;
  for (const d of cands){
    const r = await fetch(BASE + d + '.png').catch(e => ({ ok: false, status: String(e) }));
    if (r.ok){ await writeFile(`data/logo/${id}.png`, Buffer.from(await r.arrayBuffer())); logo[id] = 1; ok.push(`${id}←${d}`); done = true; break; }
    else console.log(id, d, r.status);
  }
  if (!done) ko.push(id);
}
await writeFile('data/logo.json', JSON.stringify(logo));
await writeFile('data/dex-bilan.json', JSON.stringify({ ok, ko }, null, 1));
console.log(`Logos Dex : ${ok.length} récupérés, ${ko.length} sans logo`, ko.join(' '));
