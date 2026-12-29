// Symboles d'extension Pokémon (Poképédia, « Symbole <Série> <Extension> JCC.png »), téléchargés dans data/sym/<id TCGdex>.png
// et index data/sym.json { "<id TCGdex>": 1 }. Rapprochement par le nom français de l'extension (TCGdex).
import { copyFile, writeFile, mkdir, readdir } from 'node:fs/promises';
const UA = { 'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' };
const API = 'https://www.pokepedia.fr/api.php?format=json&';
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Réseau parfois capricieux (certificat, connexion coupée) : 4 essais espacés
const J = async u => { for (let k = 0; ; k++){ try { return await fetch(u, { headers: UA }).then(r => r.json()); } catch (e){ if (k >= 3) throw e; await sleep(4000 * (k + 1)); } } };
const nm = s => String(s || '').toLowerCase().replace(/ᵉ/g, 'e').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// 1) Fichiers « Symbole_…_JCC.png »
const files = [];
let cont = '';
for (let k = 0; k < 20; k++){
  const j = await J(`${API}action=query&list=allimages&aiprefix=Symbole_&ailimit=500&aiprop=url|size${cont}`);
  files.push(...j.query.allimages.filter(i => /_JCC\.png$/i.test(i.name)));
  if (!j.continue) break;
  cont = `&aicontinue=${encodeURIComponent(j.continue.aicontinue)}`;
}
const F = files.map(f => ({ ...f, k: nm(f.name.replace(/^Symbole_/, '').replace(/_JCC\.png$/i, '')) }));
console.log('symboles Poképédia :', F.length);

// 2) Extensions TCGdex (français), hors TCG Pocket
const SERIES = { sv: 'ecarlateetviolet', swsh: 'epeeetbouclier', sm: 'soleiletlune', xy: 'xy', bw: 'noir&blanc', dp: 'diamant&perle', pl: 'platine',
  hgss: 'heartgoldsoulsilver', me: 'megaevolution', ex: 'ex', ecard: 'expedition', neo: 'neo', base: '' };
const MANUAL = { svp: 'promosv', mep: 'promome', basep: 'promowizards', '30th': '30eanniversaire',
  dp4: 'diamant&perleduelsausommet', hgss4: 'hstriomphe', pop7: 'popseries7',
  '2018sm-fr': "collectionmcdonald's2018(france)", '2019sm-fr': "collectionmcdonald's2019(france)",
  'tk-ex-p': 'exkitdresseur2posipi', 'tk-ex-m': 'exkitdresseur2negapi', 'tk-dp-l': 'diamant&perlekitdresseurlucario', 'tk-dp-m': 'diamant&perlekitdresseurmanaphy',
  'tk-bw-z': 'noir&blanckitdudresseurzoroark', 'tk-bw-e': 'noir&blanckitdudresseurminotaupe', 'tk-xy-p': 'xykitdudresseurpikachucatcheur',
  'tk-sm-l': 'soleiletlunekitdudresseurlougaroc', 'tk-sm-r': "soleiletlunekitdudresseurraichud'alola",
  sve: 'ecarlateetvioletenergiedebase', mee: 'megaevolutionenergiedebase' };
// Sous-extensions : symbole de l'extension principale
const PARENT = { swsh9tg: 'swsh9', swsh10tg: 'swsh10', swsh11tg: 'swsh11', swsh12tg: 'swsh12', 'swsh12.5gg': 'swsh12.5', 'swsh4.5sv': 'swsh4.5',
  sma: 'sm115', cel25cc: 'cel25', '30th-c': '30th', rc: 'bw11', exu: 'ex10', '2018sm': '2018sm-fr', '2019sm': '2019sm-fr' };
const sets = (await J('https://api.tcgdex.net/v2/fr/sets')).filter(s => !/^([AB]\d|P-A)/.test(s.id));
const out = {}, miss = [];
await mkdir('data/sym', { recursive: true });
for (const s of sets){
  const n = nm(s.name), pre = Object.entries(SERIES).find(([p]) => s.id.startsWith(p));
  const ser = pre ? nm(pre[1]) : '';
  let f = MANUAL[s.id] ? F.find(x => x.k === nm(MANUAL[s.id])) : null;
  f ||= F.find(x => x.k === n) || F.find(x => ser && x.k === ser + n)
    || F.filter(x => x.k.endsWith(n) && n.length >= 3).sort((a, b) => (b.k.startsWith(ser) ? 1 : 0) - (a.k.startsWith(ser) ? 1 : 0) || a.k.length - b.k.length)[0];
  if (!f){ miss.push(`${s.id} ${s.name}`); continue; }
  try {
    const r = await fetch(f.url, { headers: UA });
    if (!r.ok) throw new Error(r.status);
    await writeFile(`data/sym/${s.id}.png`, Buffer.from(await r.arrayBuffer()));
    out[s.id] = f.name;
  } catch { miss.push(`${s.id} ${s.name} (téléchargement)`); }
  await sleep(300);
}
// 3) Extensions encore sans symbole : symbole TCGdex, sinon Bulbagarden Archives (« SetSymbol<nom anglais>.png »)
const enSets = await J('https://api.tcgdex.net/v2/en/sets').catch(() => []);
const cp = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '');
for (const s of sets.filter(s => !out[s.id] && !PARENT[s.id])){
  let ok = false;
  const d = await J(`https://api.tcgdex.net/v2/fr/sets/${encodeURIComponent(s.id)}`).catch(() => null);
  for (const u of d && d.symbol ? [d.symbol + '.png', d.symbol + '.webp'] : []){
    const r = await fetch(u, { headers: UA }).catch(() => null);
    if (r && r.ok){ await writeFile(`data/sym/${s.id}.png`, Buffer.from(await r.arrayBuffer())); out[s.id] = 'tcgdex'; ok = true; break; }
  }
  if (!ok){
    const en = (enSets || []).find(x => x.id === s.id);
    const names = en ? [...new Set([cp(en.name), cp(String(en.name).replace(/\bBlack Star\b/i, ''))])] : [];
    if (names.length){
      const j = await J(`https://archives.bulbagarden.net/w/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=${encodeURIComponent(names.map(n => `File:SetSymbol${n}.png`).join('|'))}`).catch(() => null);
      const url = j && Object.values(j.query.pages).map(p => p.imageinfo && p.imageinfo[0].url).find(Boolean);
      const r = url ? await fetch(url, { headers: UA }).catch(() => null) : null;
      if (r && r.ok){ await writeFile(`data/sym/${s.id}.png`, Buffer.from(await r.arrayBuffer())); out[s.id] = 'bulbagarden'; ok = true; }
    }
  }
  if (ok){ const i = miss.findIndex(m => m.startsWith(s.id + ' ')); if (i >= 0) miss.splice(i, 1); }
  await sleep(300);
}
// 3b) Extensions qui n'existent qu'en anglais chez TCGdex (Set de Base 2, Skyridge, Arceus…) : symbole TCGdex anglais, sinon Bulbagarden
{
  const frIds = new Set(sets.map(s => s.id));
  for (const s of (enSets || []).filter(s => !frIds.has(s.id) && !/^([AB]\d|P-A)/.test(s.id) && !out[s.id] && !PARENT[s.id])){
    let ok = false;
    const d = await J(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(s.id)}`).catch(() => null);
    for (const u of d && d.symbol ? [d.symbol + '.png', d.symbol + '.webp'] : []){
      const r = await fetch(u, { headers: UA }).catch(() => null);
      if (r && r.ok){ await writeFile(`data/sym/${s.id}.png`, Buffer.from(await r.arrayBuffer())); out[s.id] = 'tcgdex-en'; ok = true; break; }
    }
    if (!ok){
      const names = [...new Set([cp(s.name), cp(String(s.name).replace(/\bBlack Star\b/i, ''))])];
      const j = await J(`https://archives.bulbagarden.net/w/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=${encodeURIComponent(names.map(n => `File:SetSymbol${n}.png`).join('|'))}`).catch(() => null);
      const url = j && j.query && Object.values(j.query.pages).map(p => p.imageinfo && p.imageinfo[0].url).find(Boolean);
      const r = url ? await fetch(url, { headers: UA }).catch(() => null) : null;
      if (r && r.ok){ await writeFile(`data/sym/${s.id}.png`, Buffer.from(await r.arrayBuffer())); out[s.id] = 'bulbagarden'; ok = true; }
    }
    if (!ok) miss.push(`${s.id} ${s.name} (anglaise)`);
    await sleep(300);
  }
}
// 4) Logos Poképédia (« Logo_<même nom>_JCC.png ») pour les extensions sans logo chez TCGdex : data/logo/<id>.png
await mkdir('data/logo', { recursive: true });
const logos = {};
for (const s of sets){
  const d = await J(`https://api.tcgdex.net/v2/fr/sets/${encodeURIComponent(s.id)}`).catch(() => null);
  if (!d || d.logo || !out[s.id] || !/^Symbole_/.test(out[s.id])) continue;
  const name = out[s.id].replace(/^Symbole_/, 'Logo_');
  const j = await J(`${API}action=query&prop=imageinfo&iiprop=url&iiurlwidth=400&titles=${encodeURIComponent('File:' + name)}`).catch(() => null);
  const ii = j && Object.values(j.query.pages)[0].imageinfo;
  const url = ii && (ii[0].thumburl || ii[0].url);
  if (!url) continue;
  const r = await fetch(url, { headers: UA }).catch(() => null);
  if (r && r.ok){ await writeFile(`data/logo/${s.id}.png`, Buffer.from(await r.arrayBuffer())); logos[s.id] = 1; }
  await sleep(300);
}
// Sous-extensions sans logo (ex. 30th-c « Collection Classique ») : logo de l'extension qui a le même symbole
const LOGO_SAME = { '30th-c': '30th' };
for (const s of sets){
  const twin = LOGO_SAME[s.id] || Object.keys(logos).find(id => id !== s.id && out[id] && out[id] === out[s.id]);
  if (logos[s.id] || !twin || !logos[twin]) continue;
  await copyFile(`data/logo/${twin}.png`, `data/logo/${s.id}.png`); logos[s.id] = 1;
}
// Garder les visuels déjà dans le dossier (repris de Dex ou ajoutés à la main) : l'index les oubliait à chaque passage
for (const f of await readdir('data/logo')) if (/\.png$/.test(f) && f !== 'promo.png') logos[f.slice(0, -4)] = 1;
await writeFile('data/logo.json', JSON.stringify(logos));
console.log(`Logos Poképédia (extensions sans logo TCGdex) : ${Object.keys(logos).length}`);
for (const [c, p] of Object.entries(PARENT)) if (!out[c] && out[p]){
  await writeFile(`data/sym/${c}.png`, await (await import('node:fs/promises')).readFile(`data/sym/${p}.png`)); out[c] = out[p];
  const i = miss.findIndex(m => m.startsWith(c + ' ')); if (i >= 0) miss.splice(i, 1);
}
// Pokécardex : symboles des extensions encore sans symbole (sigle Pokécardex) et symboles des extensions japonaises
const PCDX = 'https://pokecardex.b-cdn.net/assets/images/';
const PCDX_FR = { base1: 'BS', wp: 'PRWC', jumbo: 'JUMBO', '2022swsh': 'MC11US', '2023sv': 'M23', rc: 'LTR' };
for (const [id, code] of Object.entries(PCDX_FR)) if (!out[id]){
  const r = await fetch(`${PCDX}symboles/${code}.png`, { headers: UA }).catch(() => null);
  if (r && r.ok){ await writeFile(`data/sym/${id}.png`, Buffer.from(await r.arrayBuffer())); out[id] = 1;
    const i = miss.findIndex(m => m.startsWith(id + ' ')); if (i >= 0) miss.splice(i, 1); }
}
// Sigles relevés sur les fiches des cartes japonaises de Pokécardex (« /series/jp/<sigle> ») ; index : sigle en minuscules sans tiret → sigle
const PCDX_JP = ["20TH", "ADK", "ADV1", "ADV2", "ADV3", "ADV4", "ADV5", "ADVP", "AGF", "ALP", "BDDP2", "BDK", "BGS", "BKB", "BKC", "BKR", "BKT", "BKV", "BKW", "BKZ", "BSDM", "BSDR", "BTV", "BW1B", "BW1W", "BW2", "BW3B", "BW3P", "BW4", "BW5G", "BW5O", "BW6B", "BW6O", "BW7", "BW8B", "BW8P", "BW9", "BWP", "CDCH", "CLF", "CLK", "CLL", "CP1", "CP2", "CP3", "CP4", "CP5", "CP6", "CPM", "CPS", "CS1", "DCSDP3", "DP1", "DP2", "DP3", "DP4D", "DP4M", "DP5C", "DP5T", "DP6", "DPP", "DPTP", "DS", "EBB", "EGCS", "EPDIA", "EPDP1", "EPDP8", "EPGIR", "EPPAL", "ERB", "ES1", "ES2", "ES3", "ES4", "ES5", "EXCHN", "EXKR", "FCS", "FECS", "GBCHIM", "GBED", "GBER", "GBLAHD", "GBLOHD", "GBMLCR", "GBMLLU", "GBMLME", "GBMLMI", "GBPIKA", "GBPIPL", "GBR", "GBTURT", "GDDKD", "GTGYM", "HCGYM", "HIBPC", "HRDK", "HRTF", "HRTL", "HS", "HSP", "HSPL", "HSZ", "HXY", "IGCS", "IPB", "IPNCH", "IPNTH", "IPS", "JUMBO", "KCGYM", "KLD", "KPK", "L1HG", "L1SS", "L2", "L3", "LL", "LMEL", "LMEM", "LP", "M1L", "M1S", "M2", "M2A", "M3", "M4", "M5", "M6", "M6A", "M7", "MA", "MBD", "MBG", "MC", "MCMP", "MCRP", "MCS", "MCS10", "MCVS5", "MCVS6", "MCVS7", "MCVS8", "MCVS9", "MDB", "MDK", "MECS", "MEDK", "MEE", "MEM", "MEZ", "MF", "MG", "MGG", "MGM", "MKB", "MKT", "MMBP", "MMBS", "MMCS", "MP", "MP1", "MPS", "MUCS", "NCGYM", "NEO1", "NEO2", "NEO3", "NEO4", "NRGY", "OKCS", "OR1", "OR2", "OR3", "OR4", "OR5", "OR6", "PBG", "PCG1", "PCG2", "PCG3", "PCG4", "PCG5", "PCG6", "PCG7", "PCG8", "PCG9", "PCGP", "PCSDP3", "PESD", "PKB", "PLAY", "PP", "PPD", "PRT", "PT1", "PT2", "PT3", "PT4", "PW", "QCPFIR", "QCPG", "QCPL", "QCPP", "QCPW", "QSGSG", "QSGSR", "RADP2", "RCS", "S10A", "S10B", "S10D", "S10P", "S11", "S11A", "S12", "S12A", "S1A", "S1H", "S1W", "S2", "S2A", "S3", "S3A", "S4", "S4A", "S5A", "S5I", "S5R", "S6A", "S6H", "S6K", "S7D", "S7R", "S8", "S8A", "S8A-G", "S8AP", "S8B", "S9", "S9A", "SA-1", "SA-2", "SA-3", "SA-4", "SA-5", "SB", "SC", "SC-C", "SC-G", "SC2", "SCS", "SD", "SDK", "SEF", "SEK", "SF", "SGG", "SGI", "SH", "SI", "SJ", "SK", "SLD", "SLL", "SM10", "SM10A", "SM10B", "SM11", "SM11A", "SM11B", "SM12", "SM12A", "SM1M", "SM1P", "SM1S", "SM2K", "SM2L", "SM2P", "SM3H", "SM3N", "SM3P", "SM4A", "SM4P", "SM4S", "SM5M", "SM5P", "SM5S", "SM6", "SM6A", "SM6B", "SM7", "SM7A", "SM7B", "SM8", "SM8A", "SM8B", "SM9", "SM9A", "SM9B", "SMA", "SMB", "SMC", "SMD", "SME", "SMF", "SMG", "SMH", "SMI", "SMJ", "SMK", "SML", "SMM", "SMN", "SMP", "SMP1", "SMP2", "SN", "SNPN", "SO", "SOIS", "SP1", "SP2", "SP4", "SPCHA", "SPD", "SPGAL", "SPGAR", "SPINF", "SPP", "SPZ", "STCS", "STECS", "SV10", "SV11B", "SV11W", "SV1A", "SV1S", "SV1V", "SV2A", "SV2D", "SV2P", "SV3", "SV3A", "SV4A", "SV4K", "SV4M", "SV5A", "SV5K", "SV5M", "SV6", "SV6A", "SV7", "SV7A", "SV8", "SV8A", "SV9", "SV9A", "SVAL", "SVAM", "SVAW", "SVB", "SVC", "SVD", "SVEL", "SVEM", "SVF", "SVG", "SVHK", "SVHM", "SVI", "SVJL", "SVJP", "SVK", "SVLN", "SVLS", "SVM", "SVN", "SVOD", "SVOM", "SVP", "SZD", "TCGYM", "TCS", "TOCS", "TRCS", "TYRCS", "UPC", "VCBR", "VM1", "VM2", "VM3", "VS", "WAK", "WCP", "WCS23", "X30", "XY", "XY10", "XY11B", "XY11P", "XY1B", "XY1R", "XY2", "XY3", "XY4", "XY5G", "XY5Y", "XY6", "XY7", "XY8B", "XY8R", "XY9", "XYA", "XYB", "XYC", "XYD", "XYE", "XYF", "XYG", "XYH", "XYP", "Y30", "YCGYM"];
await mkdir('data/symjp', { recursive: true });
const symjp = {};
for (let i = 0; i < PCDX_JP.length; i += 8) await Promise.all(PCDX_JP.slice(i, i + 8).map(async code => {
  const r = await fetch(`${PCDX}symboles_jp/${encodeURIComponent(code)}.png`, { headers: UA }).catch(() => null);
  if (r && r.ok){ await writeFile(`data/symjp/${code}.png`, Buffer.from(await r.arrayBuffer())); symjp[code.toLowerCase().replace(/[^a-z0-9]/g, '')] = code; }
}));
await writeFile('data/symjp.json', JSON.stringify(symjp));
console.log(`Symboles japonais (Pokécardex) : ${Object.keys(symjp).length} / ${PCDX_JP.length}`);
await writeFile('data/sym.json', JSON.stringify(out));

// 5) Icônes de rareté (page « Rareté » de Poképédia) : data/rar/<nom du fichier>
await mkdir('data/rar', { recursive: true });
let rfiles = [], rc = '';
for (let k = 0; k < 5; k++){
  const j = await J(`${API}action=query&list=allimages&aiprefix=${encodeURIComponent('Rareté_')}&ailimit=500&aiprop=url${rc}`);
  rfiles.push(...j.query.allimages.filter(i => /_JCC/.test(i.name)));
  if (!j.continue) break; rc = `&aicontinue=${encodeURIComponent(j.continue.aicontinue)}`;
}
const rar = {};
for (const f of rfiles){
  const r = await fetch(f.url, { headers: UA }).catch(() => null);
  if (r && r.ok){ await writeFile(`data/rar/${f.name}`, Buffer.from(await r.arrayBuffer())); rar[f.name] = 1; }
  await sleep(200);
}
// Symbole des cartes promo (à la place d'une rareté)
{ const j = await J(`${API}action=query&prop=imageinfo&iiprop=url&titles=${encodeURIComponent('File:Symbole_Promo_JCC.png')}`).catch(() => null);
  const u = j && Object.values(j.query.pages)[0].imageinfo; const r = u ? await fetch(u[0].url, { headers: UA }).catch(() => null) : null;
  if (r && r.ok){ await writeFile('data/rar/Symbole_Promo_JCC.png', Buffer.from(await r.arrayBuffer())); rar['Symbole_Promo_JCC.png'] = 1; } }
await writeFile('data/rar.json', JSON.stringify(rar));
console.log(`Icônes de rareté : ${Object.keys(rar).length}`);
console.log(`Symboles : ${Object.keys(out).length} extensions sur ${sets.length} — sans symbole : ${miss.length}`);
await writeFile('data/sym-bilan.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), total: sets.length, avec: Object.keys(out).length, sans: miss }, null, 1));
console.log(JSON.stringify(miss));
