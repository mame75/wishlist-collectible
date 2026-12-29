// Plusieurs versions d'un même numéro et d'une même rareté : couleurs (Duelist League, Legendary Duelists: Season…) et illustrations (Rarity Collection) — 29/12/2026,
// contrôle de la Magicienne des Ténèbres demandé par Ivan (RA03-EN123 : trois illustrations, le site montrait l'une avec le prix d'une autre).
// Source : noms des produits TCGplayer (data/tcgpalt.json, tcgp.mjs), reliés à Cardmarket par CardTrader (data/ct/ygo) ; vérifié sur 15 produits de la page Cardmarket enregistrée par Ivan.
// → data/yalt.json : { "CODE|rareté": [[clé, nom, nom court, produit Cardmarket, photo]] }, la première = version de base (clé vide)
import { readFile, readdir, writeFile } from 'node:fs/promises';
const J = async (f, d) => JSON.parse(await readFile(f, 'utf8').catch(() => JSON.stringify(d))), dir = async p => Object.assign({}, ...(await Promise.all((await readdir(p)).map(f => J(p + '/' + f, {})))));
const A = await J('data/tcgpalt.json', {}), CT = await dir('data/ct/ygo'), G = await dir('data/yp/c'), TP = {}; for (const f of await readdir('data/tcgp')) Object.assign(TP, await J('data/tcgp/' + f, {}));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const REN = { prismaticcollectorsrare: 'collectorsrare', prismaticultimaterare: 'ultimaterare', ultrapharaohsrare: 'ultrararepharaohsrare', secretpharaohsrare: 'secretrarepharaohsrare' };
const AB = { ultrarare: 'UR', rare: 'R', common: 'C', secretrare: 'ScR', superrare: 'SR', starlightrare: 'StR', premiumgoldrare: 'PGR' };
const COL = { Blue: 'Bleu', Green: 'Vert', Purple: 'Violet', Red: 'Rouge', Silver: 'Argent', Bronze: 'Bronze', White: 'Blanc', Black: 'Noir', Teal: 'Turquoise' };
// Extensions traitées ailleurs (tirages régionaux, rééditions : data/yreg.json) ou dont la différence est une rareté à part
const SKIP = new Set(['LOB', 'MRD', 'SRL', 'MRL', 'PSV', 'LON', 'LOD', 'IOC', 'DCR', 'LC01', 'RP01', 'RP02', '25LP', '26LP', 'SDWD', '25YC', 'OP09']);
const noise = t => /rare$|^(?:UR|SR|PUR|PCR|CR|PUtR|UtR|PSR|PlScR|QCSR|QCScR|ScR|StR)$/i.test(t) || /^[A-Z0-9]+-[A-Z]*\d+/.test(t);
function label(name){ const t = [...name.matchAll(/\(([^)]*)\)/g)].map(m => m[1].trim()).filter(x => !noise(x)), key = [], full = [], short = [];
  for (let x of t){ let m; x = x.replace(/ - DL\d+$/, '');
    if (/misprint|reprint$|qualifier|25th/i.test(x)) return null;
    if ((m = x.match(/^(Blue|Green|Purple|Red|Silver|Bronze|White|Black|Teal)\b\s*(.*)$/))){ key.push(m[1].toLowerCase()); full.push(COL[m[1]]); short.push(COL[m[1]]); x = m[2]; if (!x) continue; }
    if (/^Alternate Art(?:work)?$/i.test(x)){ key.push('alt'); full.push('Illustration alternative'); short.push('ill. alt.'); }
    else if (/^(?:Original Art(?:work)?|1st Edition Artwork)$/i.test(x)){ full.push("Illustration d'origine"); short.push(''); key.push('orig'); }
    else if (/^(?:New|Reprint) Artwork$/i.test(x)){ key.push('new'); full.push('Nouvelle illustration'); short.push('ill. 2'); }
    else if ((m = x.match(/^(\d+)(?:st|nd|rd|th) Art$/i))){ key.push('art' + m[1]); full.push(`${m[1]}${m[1] === '1' ? 're' : 'e'} illustration`); short.push(`ill. ${m[1]}`); }
    else if ((m = x.match(/^(?:Version )?([A-D]|\d)$/))){ key.push('v' + m[1].toLowerCase()); full.push('Illustration ' + m[1]); short.push('ill. ' + m[1]); }
    else if (/^HERO Art$/i.test(x)){ key.push('hero'); full.push('Illustration HÉROS'); short.push('HÉROS'); }
    else if (/^New Art$/i.test(x)){ key.push('new'); full.push('Nouvelle illustration'); short.push('ill. 2'); }
    else if (/^Arkana$/i.test(x)){ key.push('arkana'); full.push('Arkana'); short.push('Arkana'); }
    else if (/^Stamp$/i.test(x)){ key.push('stamp'); full.push('Tampon'); short.push('tampon'); }
    else return undefined; }   // mention inconnue : on ne devine pas
  return { key: key.join('-'), full: full.join(' · '), short: short.filter(Boolean).join(' ') }; }
const cat = await (await fetch('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json')).json(), P = new Map(cat.products.map(p => [p.idProduct, p])), used = new Set(Object.values(CT).flat().map(Number)), byEN = {};
for (const p of cat.products) (byEN[p.idExpansion + '|' + norm(p.name)] ||= []).push(p.idProduct);
const out = {}, st = { groupes: 0, versions: 0, sansProduit: 0, deduits: 0, ecartes: [] };
for (const [pre, m] of Object.entries(A)){ if (SKIP.has(pre)) continue;
  for (const [k, l0] of Object.entries(m)){ if (/\|EA$/.test(k)) continue; const nm = x => norm(x.replace(/\([^)]*\)/g, '')), base0 = TP[k], [code, r0] = k.split('|'), rar = REN[r0] || r0;
    let l = l0.map(([pid, name]) => ({ pid, name, lb: label(name) })); if (l.some(x => x.lb === undefined) || new Set(l.map(x => nm(x.name))).size > 1){ st.ecartes.push(k + ' ' + l.map(x => x.name).join(' / ')); continue; }
    const seen = new Set(); l = l.filter(x => x.lb && !seen.has(x.lb.key) && seen.add(x.lb.key)); if (l.length < 2){ st.ecartes.push(k); continue; }
    const col = l.some(x => /blue|green|purple|red|silver|bronze/.test(x.lb.key)); l.forEach(x => { if (!x.lb.key) x.lb = { key: 'std', full: col ? 'Normale' : "Illustration d'origine", short: '' }; x.cm = (CT[x.pid] || [])[0] || 0; });
    // Une seule version sans produit : celui qui reste dans la même extension Cardmarket, sous le même nom
    const no = l.filter(x => !x.cm), ref = l.find(x => x.cm); if (no.length === 1 && ref){ const p = P.get(ref.cm), rest = p ? (byEN[p.idExpansion + '|' + norm(p.name)] || []).filter(q => !used.has(q)) : []; if (rest.length === 1){ no[0].cm = rest[0]; st.deduits++; } }
    l.sort((a, b) => (b.pid === base0) - (a.pid === base0) || a.pid - b.pid);
    const g = G[Object.keys(G).find(n => norm(n) === nm(l[0].name))] || {}, f = g.f || [], scan = x => { const c = { blue: 'Blue', green: 'Green', purple: 'Purple', red: 'Red', silver: 'Silver', bronze: 'Bronze' }[x.lb.key], ab = AB[rar]; if (!ab || !(c || x.lb.key === 'std' && col)) return 0;
      for (const lg of ['FR', 'EN', 'NA']){ const re = new RegExp(`-${pre}-${lg}-${ab}-(?:1E|UE|LE)${c ? '-' + c : ''}\\.(?:png|jpe?g)$`), y = f.find(z => re.test(z)); if (y) return y; } return 0; };
    out[`${code}|${rar}`] = l.map((x, i) => [i ? x.lb.key : '', x.lb.full, x.lb.short, x.cm, scan(x) || x.pid]); st.groupes++; st.versions += l.length; l.forEach(x => { if (!x.cm) st.sansProduit++; }); } }
console.log({ ...st, ecartes: st.ecartes.length }, st.ecartes.slice(0, 25).join(' | ')); if (st.groupes < 200) process.exit(1);
await writeFile('data/yalt.json', JSON.stringify(out));
