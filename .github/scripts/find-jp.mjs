// Cartes japonaises de la page « Recherche » (28/12/2026, demande d'Ivan), étape 2 : listes lues par le site → data/find
//   pkj.json : cartes Pokémon japonaises (TCGdex + listes relevées sur Dex) · pkj-p.json : leurs prix · ygj.json : éditions OCG Yu-Gi-Oh! (Yugipedia, data/yp) · ygj-d.json : leurs dates de sortie · ygj-p.json : leurs prix
//   data/jpn/<extension>.json : noms français des cartes que la traduction automatique laissait en japonais ou en anglais (Dresseurs, Énergies, « X de Y ») ; la fiche les lit aussi
// Noms, visuels et raretés : mêmes règles que la fiche (_pkmCard, dexCard, ocgPrints) ; les fonctions de noms sont lues dans index.html pour rester identiques.
import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const load = async (f, d) => JSON.parse(await readFile(f, 'utf8').catch(() => JSON.stringify(d)));
const dir = async d => Object.fromEntries(await Promise.all((await readdir(d).catch(() => [])).filter(f => f.endsWith('.json')).map(async f => [decodeURIComponent(f.slice(0, -5)), await load(`${d}/${f}`, {})])));
const dict = () => { const m = new Map(), f = v => { v = v || ''; if (!m.has(v)) m.set(v, m.size); return m.get(v); }; f.list = () => [...m.keys()]; f(''); return f; };
const r2 = v => Math.round(v * 100) / 100, hash = s => createHash('md5').update(s).digest('hex').slice(0, 10), norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const H = await readFile('index.html', 'utf8'), cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); if (i < 0 || j < 0) throw new Error('index.html : repère absent ' + a); return H.slice(i, j); };
const S = await load('data/find/jp-src.json', null); if (!S || Object.keys(S.c || {}).length < 9000) throw new Error('jp-src.json absent');
const speciesNames = async d => S.sp[d] ? { fr: S.sp[d][0], ja: S.sp[d][1] } : null;
const X = new Function('speciesNames', cut('const JA_PREFIX', '/* ========= Sources de données') + cut('const pcxName', '\n') + '\n' + cut('const DEX_RAR', 'const CMJP') + cut('const DEX_NRJ_BASE', 'async function dexCard') + cut('const YP_RARITY', '};') + '};\nreturn { translateJa, pcxName, DEX_RAR, DEX_CAT, dexFrName, YP_RARITY };')(speciesNames);
// Carte sans n° de Pokédex : espèce reconnue dans le nom japonais (la plus longue)
const SP = Object.entries(S.sp).filter(x => x[1][1]).sort((a, b) => b[1][1].length - a[1][1].length), dexOf = n => { const x = SP.find(x => n.includes(x[1][1])); return x ? [+x[0]] : []; };
const CJK = /[\u3040-\u30ff\u3400-\u9fff]/, G = await dir('data/cmpg'), guide = pid => pid ? (G[`pkm-${Math.floor(pid / 20000)}`] || {})[pid] || null : null;

/* ---- Pokémon ---- */
{ const DX = await load('data/dexjp/sets.json', {}), all = Object.values(DX.series).flat(), TP = await dir('data/jpimg/tp'), DI = await dir('data/jpimg/dx'), CI = await dir('data/jpimg/ct'), TN = await dir('data/tcgpjn'), CM = Object.assign({}, ...Object.values(await dir('data/cmjp')));
  const FIX = await load('data/jpimg/fix.json', {}), LOC = await load('data/jpimg/local.json', {}), NM = await load('data/jpimg/names.json', {}), CT2 = await load('data/dexjp/ctimg.json', {}), SC = await load('data/dexjp/scans.json', {});
  // Nom anglais → nom français le plus courant, d'après les cartes internationales ; n° TCGplayer → nom anglais
  const I = await load('data/find/pkm.json', {}), E = await load('data/find/pkm-en.json', {}), cnt = {}, enName = {}, key = {};
  I.c.forEach((c, i) => { const e = (E.v === I.v && E.n[i]) || c[2], k = norm(e); if (!k) return; enName[k] ||= e; if (c[7] & 8 || (E.v === I.v && !E.n[i] && !/^[\w' .-]+$/.test(c[2]))) return; const o = cnt[k] ||= {}; o[c[2]] = (o[c[2]] || 0) + 1; });
  // TCGdex écrit parfois « Énergie Grass Croissante »
  const TY = { Grass: 'Plante', Fire: 'Feu', Water: 'Eau', Lightning: 'Électrique', Psychic: 'Psy', Fighting: 'Combat', Darkness: 'Obscurité', Metal: 'Métal', Fairy: 'Fée' };
  const frOf = k => cnt[k] ? X.pcxName(Object.entries(cnt[k]).sort((a, b) => b[1] - a[1])[0][0]).replace(/^(Énergie) (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy)\b/, (m, a, t) => `${a} ${TY[t]}`) : '';
  for (const o of Object.values(await dir('data/tcgpj'))) for (const [k, l] of Object.entries(o)) for (const e of l) key[e[0]] = k;
  const ROWS = {}; for (const s of all) if (s[7]){ ROWS[s[0]] = await load(`data/dexjp/c/${encodeURIComponent(s[0])}.json`, []); ROWS[s[0]].forEach(r => { enName[norm(r[1])] ||= r[1]; }); }
  Object.assign(enName, await load('data/jpnames.json', {}));   // noms TCGplayer (tâche « Photos TCGplayer »)
  // Noms anglais bien écrits : cartes Cardmarket (métacartes), puis adresses des visuels CardTrader (« show_delicious-onigiri-063-… »)
  for (const o of Object.values(await dir('data/ct/mc'))) for (const l of Object.values(o)) for (const m of l){ const n = String(m[1] || '').replace(/ [\[(].*$/, '').trim(); if (n && !CJK.test(n)) enName[norm(n)] ||= n; }
  for (const o of [...Object.values(CI), ...Object.values(CT2)]) for (const u of Object.values(o)){ const w = (u.match(/_([a-z0-9-]+?)-\d+-/) || [, ''])[1]; if (w) enName[w.replace(/-/g, '')] ||= w.split('-').map(z => z ? z[0].toUpperCase() + z.slice(1) : '').join(' ').replace(/(\w) S\b(?= )/g, "$1's"); }
  // « Falkner's Pidgeot » → « Roucarnage d'Albert », « Light Arcanine » → « Arcanin Lumineux » (anciennes extensions seulement japonaises)
  const spEn = {}; for (const l of Object.values(ROWS)) for (const r of l) for (const [d, en] of r[6] || []) if (d && en && S.sp[d]) spEn[norm(en)] ||= S.sp[d][0]; for (const k of Object.keys(cnt)) if (!spEn[k]){ const f = frOf(k); if (SP.some(x => x[1][0] === f)) spEn[k] = f; }
  const OWN = { falkners: 'Albert', bugsys: 'Hector', whitneys: 'Blanche', mortys: 'Mortimer', chucks: 'Chuck', jasmines: 'Jasmine', pryces: 'Frédo', clairs: 'Sandra', wills: 'Clément', kogas: 'Koga', brunos: 'Aldo', karens: 'Marion', lances: 'Peter', janines: 'Jeannine', brocks: 'Pierre', mistys: 'Ondine', ltsurges: 'Major Bob', erikas: 'Erika', sabrinas: 'Morgane', blaines: 'Auguste', giovannis: 'Giovanni', rockets: 'la Team Rocket', teamrockets: 'la Team Rocket' };
  const compose = k => { for (const [o, f] of Object.entries(OWN)) if (k.startsWith(o) && spEn[k.slice(o.length)]) return `${spEn[k.slice(o.length)]} ${f === 'Major Bob' ? 'du ' : /^[AEIOUH]/.test(f) ? "d'" : 'de '}${f}`;
    for (const [o, f] of [['light', 'Lumineux'], ['dark', 'Obscur'], ['shining', 'Brillant']]) if (k.startsWith(o) && spEn[k.slice(o.length)]) return `${spEn[k.slice(o.length)]} ${f}`; return ''; };
  const by = {}; for (const id of Object.keys(S.c)) (by[id.slice(0, id.lastIndexOf('-'))] ||= []).push(id);
  const sets = [], rar = dict(), typ = dict(), cat = dict(), illus = dict(), c = [], p = [], names = {}, ja = {}, late = [], st = { fr: 0, en: 0, ja: 0, px: 0, img: 0 };
  // Contrôle avec Pokécardex (31/12/2026) : raretés, noms et versions corrigés (data/pkjfix.json), versions spéciales avec leur produit (data/pcxvar/jp-…)
  const JF = await load('data/pkjfix.json', {}), PXJ = {}, vers = {};
  const push = (si, lid, name, rr, ty, ca, il, bits, img, en, price, rev) => { const sid = sets[si][0], fx = JF[`${sid}-${lid}`]; if (fx){ if (fx[0] !== 0) rr = fx[0]; if (fx[1]) name = fx[1]; if (fx[2]) bits = fx[2]; } if (!(bits & 4)) rev = 0; else if ((bits & 7) === 4 && fx && !(rev > 0)) rev = price;
    const px = (PXJ[sid] || {})[String(lid).toLowerCase().replace(/^([a-z]*)0+(\d)/, '$1$2')]; if (px && px.length) vers[c.length] = px.map(l => !Array.isArray(l) ? l : [l[0], l[1] || 0, l[2] || 0, l[3] || 0, l[4] === 'n' ? 0 : spx(guide(l[2]), l[0], l[4] === 'h'), ...(l[4] === 'h' ? [1] : l[4] === 'n' ? [2] : [])]);
    c.push([si, lid, name, rar(rr), typ(ty), cat(ca), illus(il), bits, img || 0, en && norm(en) !== norm(name) ? en : 0]); p.push(rev > 0 ? [price > 0 ? r2(price) : 0, r2(rev)] : price > 0 ? r2(price) : 0); if (price > 0) st.px++; if (img) st.img++; };
  const spx = (g, l, hc) => { if (hc) return g && g[4] > 0 ? r2(g[4]) : 0; if (!g) return 0; const ok = v => v > 0 ? v : null, a = ok(g[0]), b = ok(g[4]), fixe = a != null && g[0] === g[1];   // même règle que spCol dans index.html
    if (b != null && (a == null || /^reverse (pok[ée] ?ball|master ?ball|rocket)|cosmos reverse/i.test(l || '') || (fixe && g[4] !== g[5]))) return r2(b); if (fixe && b == null && g[2] >= 5 && g[2] > 8 * a) return 0; const v = a ?? ok(g[3]); return v ? r2(v) : 0; };
  for (const [k, o] of Object.entries(await dir('data/pcxvar'))) if (k.startsWith('jp-')) PXJ[k.slice(3).replace(/^dx-/, 'dx:')] = o;
  const priceOf = cm => { const g = guide(cm); return g ? [g[0] ?? g[1] ?? g[3] ?? 0, g[4] ?? 0] : [0, 0]; };   // Cardmarket seulement, comme dans toutes les listes
  for (const x of all){ const [k, , , , , , tid, hasC] = x, have = new Set();
    if (tid){ const T = by[tid] || [], si = sets.push([tid, (S.s[tid] || [])[1] || 0, (S.s[tid] || [])[2] || '']) - 1, seen = new Set(); T.sort((a, b) => a < b ? -1 : 1);
      for (const id of T){ const o = S.c[id], lid = id.slice(tid.length + 1), n = parseInt(lid, 10) || (/^[A-Za-z]+$/.test(lid) ? lid.toUpperCase() : 0); have.add(String(parseInt(lid, 10)));
        const tpA = n ? (TP[tid] || {})[n] || (DI[tid] || {})[n] : 0, tp = tpA || (TN[tid.toLowerCase()] || {})[parseInt(lid, 10)] || 0;
        const ct = n && ((FIX[tid] || {})[n] || (CI[tid] || {})[n]);
        const img = o[7] & 1 ? 't' : ct ? ct.replace('/preview_', '/show_').replace('https://cardtrader.com/uploads/blueprints/image/', 'c') : tpA ? tpA : n && (LOC[tid] || []).includes(n) ? 'l' : o[7] & 2 ? 0 : tp || 0;
        // Un même produit donné à deux cartes de l'extension n'est juste que pour la première : alors celui de TCGplayer → CardTrader
        let cm = o[8]; if (cm && seen.has(cm)) cm = 0; if (!cm && tp && CM[tp] && !seen.has(CM[tp])) cm = CM[tp]; if (cm) seen.add(cm);
        const nrj = /^基本(.+)エネルギー$/.exec(o[0]), JN = { 草: 'Plante', 炎: 'Feu', 水: 'Eau', 雷: 'Électrique', 超: 'Psy', 闘: 'Combat', 悪: 'Obscur', 鋼: 'Métal', フェアリー: 'Fée', ドラゴン: 'Dragon' };
        const nk = parseInt(lid, 10) ? String(parseInt(lid, 10)) : lid.toUpperCase(); let name = (NM[tid] || {})[nk] || (nrj && JN[nrj[1]] ? `Énergie ${JN[nrj[1]]} de base` : await X.translateJa(o[0], o[6].length || o[3] !== 'Pokemon' ? o[6] : dexOf(o[0]))); const own = !!name && (o[6].length > 0 || o[3] !== 'Pokemon'); name = name ? X.pcxName(name) : '';
        const e = key[tp] || '';
        if (!name && e){ name = frOf(e) || compose(e); if (name && /ex$/i.test(o[0]) && /[ -]ex$/i.test(name)) name = name.replace(/[ -]ex$/i, /EX$/.test(o[0]) ? '-EX' : ' ex'); if (name) ja[o[0]] ||= name; }
        if (!name && o[3] === 'Pokemon' && !CJK.test(o[0])) name = o[6][0] === 201 && /^[a-z!?]$/i.test(o[0]) ? `Zarbi ${o[0].toUpperCase()}` : spEn[norm(o[0])] || compose(norm(o[0])) || '';   // « slugma », « Dark Haunter »
        const rr = /^none$/i.test(o[1]) ? '' : o[1], [pr, rv] = priceOf(cm, tp), row = c.length;
        push(si, lid, name || o[0], rr, o[2], o[3], o[4], o[5], img, enName[e] || e, pr, rv);
        if (!own) late.push([row, tid, nk, o[0], enName[e] || '', o[6]]); } }
    if (hasC && ROWS[k]){ const si = sets.push(['dx:' + k, 0, '']) - 1; const n0 = c.length;
      for (const [n, nameEn, rr, vars, tp, , poks, sup, nrj, artist] of ROWS[k]){ if (tid && by[tid] && have.has(String(parseInt(n, 10)))) continue;
        let name = nameEn; for (const [d, en] of poks || []) if (d && S.sp[d] && S.sp[d][0] && en && name.includes(en)) name = name.replace(en, S.sp[d][0]);
        const base = X.pcxName(X.dexFrName(name)); name = base; if (sup !== 'pokemon' && base === X.pcxName(nameEn)){ const f = frOf(norm(nameEn)); if (f && f !== base){ name = f; (names['dx-' + k] ||= {})[n] = f; } }
        const v = new Set(vars || []), bits = (v.has('normal') || v.has('firstEdition') || !v.size ? 1 : 0) + (v.has('holo') || v.has('firstEditionHolo') ? 2 : 0) + (v.has('reverseHolo') || v.has('firstEditionReverseHolo') ? 4 : 0) + ([...v].some(z => /^firstEdition/.test(z)) ? ['normal', 'holo', 'reverseHolo'].some(z => v.has(z)) ? 24 : 8 : 0);
        const ci = (CT2[k] || {})[n], img = tp || (ci ? ci.replace('https://cardtrader.com/uploads/blueprints/image/', 'c') : (SC[k] || []).includes(String(n)) ? 'd' : 0), [pr, rv] = tp ? priceOf(CM[tp], tp) : [0, 0];
        push(si, String(n), name, rr in X.DEX_RAR ? X.DEX_RAR[rr] : rr || '', sup === 'pokemon' ? nrj : '', sup, artist, bits, img, nameEn, pr, rv); }
      if (c.length === n0) sets.pop(); } }
  // Encore en japonais : même carte traduite dans une autre extension, sinon nom anglais
  // (Anciennes cartes : TCGdex a des noms japonais traduits par machine, « 軽いレディアン » pour Light Ledian ; l'espèce vient alors du n° de Pokédex)
  const byDex = (j, d) => { if (!d || d.length !== 1 || !S.sp[d[0]] || (/の/.test(j) && d[0] !== 201)) return ''; const u = d[0] === 201 && (j.match(/([a-z!?])$/i) || [])[1];
    return S.sp[d[0]][0] + (/^(軽い?|ライト)/.test(j) ? ' Lumineux' : /^(暗い|ダーク(?!ライ))/.test(j) ? ' Obscur' : /^輝く/.test(j) ? ' Brillant' : '') + (u ? ' ' + u.toUpperCase() : '') + (/ex(?=（|$)/i.test(j) ? ' ex' : '') + (/スター（/.test(j) ? ' ☆' : '') + (/デルタ種/.test(j) ? ' δ' : ''); };
  for (const [i, tid, n, j, e, d] of late){ if (CJK.test(c[i][2])){ const f = ja[j] || byDex(j, d) || (e && X.pcxName(e)); if (f){ c[i][2] = f; if (c[i][9] && norm(c[i][9]) === norm(f)) c[i][9] = 0; } } if (!CJK.test(c[i][2])) (names[tid] ||= {})[n] = c[i][2]; }
  c.forEach(x => { if (CJK.test(x[2])) st.ja++; else st.fr++; });
  const body = { sets, rar: rar.list(), typ: typ.list(), cat: cat.list(), illus: illus.list(), c }, v = hash(JSON.stringify(body));
  await writeFile('data/find/pkj.json', JSON.stringify({ v, ...body })); await writeFile('data/find/pkj-p.json', JSON.stringify({ v, p })); await writeFile('data/find/pkj-v.json', JSON.stringify({ v, s: vers }));
  await rm('data/jpn', { recursive: true, force: true }); await mkdir('data/jpn', { recursive: true }); for (const [k, o] of Object.entries(names)) await writeFile(`data/jpn/${encodeURIComponent(k)}.json`, JSON.stringify(o));
  console.log('Pokémon japonais :', c.length, 'cartes ·', sets.length, 'extensions ·', st.px, 'prix ·', st.img, 'visuels · encore en japonais', st.ja, '· noms ajoutés', Object.values(names).reduce((n, o) => n + Object.keys(o).length, 0)); }

// Illustrations alternatives et anciennes maquettes : mêmes versions que OALT dans index.html (29/12/2026, demande d'Ivan)
const VA = /^(?:AA[2-6]?|MangaStyle-(?:Monochrome|Color)|OriginalLayout|S[13])$/, VF = /-(?:AA\d?|MangaStyle-\w+|OriginalLayout|S\d)\./;
const OCGX = JSON.parse((/const OCGX = (\{.*\});/.exec(H) || [, '{}'])[1]);   // versions absentes de Yugipedia, ajoutées à la main
/* ---- Yu-Gi-Oh! OCG : mêmes lignes et mêmes fichiers que ocgPrints ---- */
{ const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u); if (r.ok) return await r.json(); } catch {} await new Promise(r => setTimeout(r, 2000 * (i + 1))); } return null; };
  const Y = 'https://db.ygoprodeck.com/api/v7/cardinfo.php', A = await get(Y), F = await get(Y + '?language=fr'); if (!A || !A.data || A.data.length < 10000) throw new Error('liste YGOPRODeck incomplète');
  const frName = new Map(((F && F.data) || []).map(x => [x.id, x.name])), C = Object.assign({}, ...Object.values(await dir('data/yp/c'))), sets = dict(), rar = dict(), type = dict(), race = dict(), attr = dict(), c = []; // Cartes des listes officielles dont la galerie manque ou porte un autre nom (« Maliss <P> White Rabbit »), relevées par ygj-miss.mjs (31/12)
  const MISS = {}, nk = n => norm(n.replace(/\{\{=\}\}/g, '=').replace(/β/g, ' Beta').replace(/Ω/g, ' Omega').replace(/\s*\([^)]*\)$/, '')), INV = {}; for (const [a, b] of Object.entries(X.YP_RARITY)) (INV[norm(b)] ||= []).push(a);
  for (const m of await load('data/yjmiss.json', [])) if (!/^DP\d+-(?:JP)?\d\d$|-JPT\d/.test(m[0])) (MISS[nk(m[2])] ||= []).push(m);   // sans les cartes de conseils des Duelist Packs ni les jetons
  const missRows = (l, seen) => l.flatMap(([code, set, , rr, ea, fl]) => (S.d[set] || '') > today ? [] : (rr.length ? rr : ['Common']).flatMap(r0 => { const r = X.YP_RARITY[r0] || r0, k = `${code}|${norm(r)}`; if (seen.has(k)) return []; seen.add(k);
    const pre = code.split('-')[0], f = fl.filter(z => (INV[norm(r)] || []).some(a => z.includes(`-${pre}-JP-${a}.`) || z.includes(`-${pre}-JP-${a}-`))).sort((a, b) => a.length - b.length)[0], u = f && f.replace(/ /g, '_'); np++; if (u) ni++; return [[sets(set), code, rar(r), u ? createHash('md5').update(u).digest('hex').slice(0, 2) + u : 0, ...(ea ? [2] : [])]]; }));
  const today = new Date().toISOString().slice(0, 10); const SL = {}; for (const o of Object.values(await dir('data/yp/s'))) for (const k in o){ const m = /^Set Card Lists:(.*) \(OCG-JP\)$/.exec(k); if (m) SL[m[1]] = o[k]; }
  // La galerie de la carte oublie parfois « illustration étendue » (Crâne Invoqué VP26-JP001, signalé par Ivan le 31/12) : la liste de l'extension le dit. 2 : existe seulement en étendue
  const eaSeul = (set, code, rr) => { const e = (SL[set] || {})[code], k = norm(rr); return !!e && (e[1] || []).includes(k) && !(e[0] || []).includes(k); }; let np = 0, ni = 0, only = 0;
  const FAUX = await load('data/yjfaux.json', {}), me = n => norm(n.replace(/\s*\([^)]*\)$/, ''));   // numéros mal recopiés dans les galeries (ygj-miss.mjs)
  for (const x of A.data){ const g = C[x.name] || {}, mm = MISS[norm(x.name)]; if (!g.t && !mm) continue; const out = [], seen = new Set(), files = g.f || [];
    (g.t || '').split('{{Card gallery|region=').slice(1).forEach(b => { if (!/^JP\|\s*\n/.test(b)) return;
      b.split('\n}}')[0].split('\n').slice(1).forEach(line => { const l0 = line.split('//')[0].replace(/\s*::RP\s*$/, ''), q = l0.split(';').map(s => s.trim()); if (q.length < 3 || !q[0] || /^RD\//i.test(q[0]) || /::/.test(l0)) return;
        const [code, set, ab] = q, ea = q.slice(3).includes('EA'), alt = q.slice(3).find(z => /^[A-Z]$/.test(z)), va = ea ? '' : q.slice(3).find(z => VA.test(z)) || '', k = `${code}|${ab}|${ea}|${va}`; if (seen.has(k) || (S.d[set] || '') > today) return; seen.add(k);
        const pre = code.split('-')[0], mine = va ? files.filter(z => z.includes(`-${pre}-JP-${ab}-${va}.`)) : []; if (va && !mine.length && /^S\d/.test(va)) mine.push(...files.filter(z => z.includes(`-${pre}-JP-${ab}.`)));
        const f = (va ? mine : files.filter(z => z.includes(`-${pre}-JP-${ab}`) && !/artwork|-NC\b/i.test(z) && !VF.test(z) && (ea ? /-EA\b/.test(z) : !/-EA\b/.test(z)))).sort((a, b) => (alt ? new RegExp(`-${alt}\\.`).test(b) - new RegExp(`-${alt}\\.`).test(a) : 0) || a.length - b.length)[0] || 0;
        out.push([sets(set), code, rar(X.YP_RARITY[ab] || ab), f, ...(ea ? [1] : eaSeul(set, code, X.YP_RARITY[ab] || ab) ? va ? [2, va] : [2] : va ? [0, va] : [])]); np++; if (f) ni++; }); });
    for (const [code, set, ab, va, f] of OCGX[x.name] || []){ const k = `${code}|${ab}|false|${va}`; if (seen.has(k) || (S.d[set] || '') > today) continue; seen.add(k); out.push([sets(set), code, rar(X.YP_RARITY[ab] || ab), f, 0, va]); np++; ni++; }
    out.forEach(p => { if (p[5] && !out.some(q => q !== p && q[1] === p[1] && q[2] === p[2] && q[4] !== 1)) p.length = p[4] ? 5 : 4; });   // seule version de cette rareté
    for (let i = out.length; i--;){ const g = (FAUX[out[i][1].toUpperCase()] || {})[me(x.name)]; if (g == null) continue; const p = out[i]; if (!g || out.some(q => q !== p && q[1].toUpperCase() === g && q[2] === p[2] && (q[4] === 1) === (p[4] === 1) && q[5] === p[5])) out.splice(i, 1); else p[1] = g; }
    if (mm){ out.push(...missRows(mm, new Set(out.map(p => p[1] + '|' + norm(rar.list()[p[2]]))))); delete MISS[norm(x.name)]; }
    if (!out.length) continue; const tcg = (x.card_sets || []).length > 0; if (!tcg) only++;
    c.push([x.id, out.reverse(), ...(tcg ? [] : [x.name, frName.get(x.id) || 0, type(x.type), race(x.race), attr(x.attribute), x.linkval ? 'l' + x.linkval : x.level ?? 0])]); }
  // Cartes absentes de YGOPRODeck (cartes de collection sans effet, boosters +1) : fiche à nous, numéro hors des mots de passe à 8 chiffres
  let own = 0; for (const [k, l] of Object.entries(MISS)){ const o = missRows(l, new Set()); if (!o.length) continue; only++; own++; c.push([980000000 + parseInt(createHash('md5').update(k).digest('hex').slice(0, 5), 16), o, l[0][2].replace(/\s*\(card\)$/, ''), 0, type(''), race(''), attr(''), 0]); } console.log('fiches ajoutées', own);
  await writeFile('data/find/ygj-d.json', JSON.stringify(Object.fromEntries(sets.list().filter(n => S.d[n]).map(n => [n, S.d[n]]))));
  const body = { sets: sets.list(), rar: rar.list(), type: type.list(), race: race.list(), attr: attr.list(), c }, v = hash(JSON.stringify(body)); await writeFile('data/find/ygj.json', JSON.stringify({ v, ...body }));
  // Prix Cardmarket (moyenne 7 jours, comme la fiche) de chaque édition reliée à son produit (data/cmyj, cm-ygj.py)
  const ASK = JSON.parse(await readFile('data/ask.json', 'utf8').catch(() => '{}'));   // sans vente connue : plus bas prix demandé, relevé à la main (31/12)
  const CJ = Object.assign({}, ...Object.entries(await dir('data/cmyj')).filter(x => x[0] !== '_ct').map(x => x[1])); let nl = 0, nx = 0;
  const EN = Object.fromEntries([...A.data.map(x => [x.id, norm(x.name)]), ...c.filter(x => x[0] >= 980000000).map(x => [x[0], norm(x[2])])]);   // code commun à plusieurs cartes (« V3 ») : clé avec le nom
  const p = c.map(x => x[1].map(([, code, r, , ea, va]) => { const k = `${code.toUpperCase()}|${norm(body.rar[r])}${ea === 1 ? '|EA' : va ? '|' + va : ''}`, cm = CJ[k + '@' + EN[x[0]]] || CJ[k]; if (cm) nl++; const g = cm && (G[`ygo-${Math.floor(cm / 20000)}`] || {})[cm], q = (g ? g[0] ?? g[1] ?? g[3] : null) ?? (cm && ASK[`ygo-${cm}`] || [0])[0]; if (q > 0) nx++; return q > 0 ? r2(q) : 0; }));
  await writeFile('data/find/ygj-p.json', JSON.stringify({ v, p })); console.log('Produits Cardmarket japonais', nl, '· prix', nx);
  // Extensions japonaises (31/12/2026, demande d'Ivan) → data/yjsets.json : [nom, sigle, cartes, versions, date, première date, carte de couverture, visuel]. Mêmes regroupements et mêmes comptes que la page (yjn et markNoJ sont lus dans index.html)
  const Z = new Function('norm', cut('const YJ_SAME', 'YJ_GRP.forEach(g => BYCODE') + '\nreturn { yjn, markNoJ, YJ_GRP };')(norm), GR = new Set(Z.YJ_GRP.map(g => g[0])), IM = await load('data/yjimg-src.json', {}), have = new Set((await Promise.all((await readdir('images/ygo')).filter(d => /^\d\d$/.test(d)).map(d => readdir('images/ygo/' + d)))).flat()), E = {};
  c.forEach((x, i) => { const l = Z.markNoJ(x[1].map(([s, code, r, f, ea, va], j) => ({ set: body.sets[s], code, rarity: body.rar[r], ...(ea === 1 ? { ea: true } : {}), ...(va ? { alt: va } : {}), px: p[i][j] })));
    for (const q of l){ const n = Z.yjn(q.set), e = E[n] ||= { c: new Set(), v: new Set(), d: [], pre: {}, top: [0, 0], src: {} }, id = x[0] + (GR.has(n) ? '@' + q.code : ''), pre = q.code.split('-')[0];
      e.c.add(id); e.v.add(`${id}|${norm(q.rarity)}|${q.ea ? 1 : 0}|${q.no || ''}`); e.src[q.set] = (e.src[q.set] || 0) + 1; e.pre[pre] = (e.pre[pre] || 0) + 1; if (S.d[q.set]) e.d.push(S.d[q.set]); if (have.has(x[0] + '.webp') && (!e.top[1] || q.px > e.top[0])) e.top = [q.px || 0, x[0]]; } });
  const big = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(x => x[0]), PIC = [/-(?:Booster|Deck|Box)[^-]*JP(?:-[^-]*)?\.\w+$/, /(?:Booster|Deck|Pack|Box|Tin).*JP/, /^[^-]*-JP\.png$/, /HousingMount|^Starter Box.*(?<!back)\.png$/, /JP-Poster|Poster-JP|-Poster\.png/, /PromoJP/, /AE/, /^Duel Terminal.*jpg$|JoeyJP/];
  const pic = (n, e, pre) => { if (GR.has(n)) return 0; const l = big(e.src).flatMap(s => (IM[s] || [[]])[0].concat((IM[s] || [, ''])[1] || [])).filter(f => f && !/\.svg$|\.gif$|Sleeve|KR\.|EN\.|-AssistPack/.test(f) || /Assist Pack$/.test(n) && /JP-AssistPack/.test(f)); const own = l.filter(f => f.startsWith(pre + '-')); for (const L of [own, l]) for (const t of PIC){ const f = L.find(f => t.test(f)); if (f){ const u = f.replace(/ /g, '_'); return createHash('md5').update(u).digest('hex').slice(0, 2) + '/' + encodeURIComponent(u); } } return 0; };
  const YS = Object.entries(E).map(([n, e]) => { const d = e.d.sort(), pre = big(e.pre)[0]; return [n, GR.has(n) ? '' : pre, e.c.size, e.v.size, (GR.has(n) ? d[d.length - 1] : d[0]) || '', GR.has(n) && d[0] !== d[d.length - 1] ? d[0] : 0, e.top[1], pic(n, e, pre)]; }).sort((a, b) => b[4].localeCompare(a[4]) || (a[0] < b[0] ? -1 : 1));
  await writeFile('data/yjsets.json', JSON.stringify(YS)); console.log('Extensions japonaises', YS.length, '· avec visuel', YS.filter(x => x[7]).length);
  console.log('Yu-Gi-Oh! OCG :', c.length, 'cartes ·', np, 'éditions ·', ni, 'scans · seulement au Japon', only); }
