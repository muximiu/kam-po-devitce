/* Průvodce pro deváťáky: four steps from what the pupil enjoys to three fields for the application. No framework, no build step.
   Reads the same data as the main page (../data/*.json) plus ../data/pruvodce.json: activities with their O*NET profile, descriptions,
   weekly hours, topic names, deadlines and the deadlines of single schools.
   State lives in F. Stored in this browser under "pruvodce-v1": the taps, the directions and the three fields, never the town or the points.
   infra/pruvodce_pokryti.js loads this file in node and calls priprav() and navrhni(); keep them free of the page. */
"use strict";
const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...deti) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...deti.flat().filter((d) => d !== null && d !== undefined && d !== ""));
  return n;
};
const svg = (obsah) => { const n = document.createElementNS("http://www.w3.org/2000/svg", "svg"); n.setAttribute("viewBox", "0 0 48 48"); n.setAttribute("aria-hidden", "true"); n.innerHTML = obsah; return n; };
const FAJFKA = '<path d="M9 25l10 10 20-22"/>';
const plain = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const cz = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 }), abc = new Intl.Collator("cs");
const plural = (n, jeden, dva, pet, zlomek) => `${cz.format(n)}\u00a0${!Number.isInteger(Math.round(n * 10) / 10) ? zlomek || dva : n === 1 ? jeden : n > 1 && n < 5 ? dva : pet}`;

/* Icons of the activities in step 1; everything else about them comes from data/pruvodce.json. */
const OBRAZKY = {
  elektro: '<rect x="14" y="14" width="20" height="20" rx="3"/><path d="M19 14V6M29 14V6M19 42v-8M29 42v-8M14 19H6M14 29H6M42 19h-8M42 29h-8"/><circle cx="24" cy="24" r="3.5"/>',
  pocitac: '<rect x="12" y="5" width="24" height="38" rx="3"/><path d="M17 12h14M17 18h14"/><circle cx="24" cy="31" r="5"/><path d="M24 31h0"/>',
  kod: '<rect x="5" y="9" width="38" height="30" rx="4"/><path d="M5 17h38M18 23l-5 5 5 5M30 23l5 5-5 5M26 22l-4 12"/>',
  kyber: '<rect x="9" y="21" width="30" height="22" rx="4"/><path d="M16 21v-6a8 8 0 0 1 16 0v6M24 29v6"/>',
  fyzika: '<circle cx="24" cy="24" r="3"/><ellipse cx="24" cy="24" rx="19" ry="7.5"/><ellipse cx="24" cy="24" rx="19" ry="7.5" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="7.5" transform="rotate(120 24 24)"/>',
  motory: '<circle cx="11" cy="32" r="7"/><circle cx="37" cy="32" r="7"/><path d="M11 32h9l4-8M18 32h11l3-9M9 20h11l3 3h10l4 9M33 23l-4-11h-5M23 23c0-5 3-6 8-6"/>',
  kov: '<path d="M4 13h29c1 5 5 8 11 8v4H32l-4 6v5h7v6H13v-6h7v-5l-4-6h-2C8 25 4 20 4 13z"/>',
  drevo: '<path d="M27 7l14 14-7 7-14-14zM26 20L9 37l4 4 17-17"/>',
  pokusy: '<path d="M18 6h12M20 6v13L9 38a3 3 0 0 0 2.6 4.5h24.8A3 3 0 0 0 39 38L28 19V6M14.5 30h19"/>',
  zvirata: '<ellipse cx="11" cy="22" rx="4" ry="5.5"/><ellipse cx="19" cy="12" rx="4" ry="5.5"/><ellipse cx="30" cy="12" rx="4" ry="5.5"/><ellipse cx="38" cy="22" rx="4" ry="5.5"/><path d="M24.5 23c6 0 11 6.500 11 12 0 4-4 5.500-11 4-7 1.500-11 0-11-4 0-5.500 5-12 11-12z"/>',
  vareni: '<path d="M9 21h30v14a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6zM9 26H4M44 26h-5M18 14c0-3 3-3 3-7M27 14c0-3 3-3 3-7"/>',
  kresleni: '<path d="M8 40l3-11L33 7l8 8-22 22zM28 12l8 8"/>',
  mladsi: '<circle cx="17" cy="12" r="6"/><path d="M6 41v-8a9 9 0 0 1 9-9h4a9 9 0 0 1 9 9v8"/><circle cx="37" cy="24" r="4.500"/><path d="M33 41v-4a4.500 4.500 0 0 1 9 0v4"/>',
  pomoc: '<rect x="6" y="14" width="36" height="27" rx="4"/><path d="M18 14V8h12v6M24 20v15M16.500 27.500h15"/>',
  obchod: '<path d="M26 6h16v16L22 42 6 26z"/><circle cx="34" cy="14" r="2.500"/>',
  zasah: '<path d="M8 31a16 16 0 0 1 32 0"/><path d="M4 31h40v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM24 15v16M17 17.500l3 13.500M31 17.500l-3 13.500"/>',
  sport: '<circle cx="24" cy="24" r="18"/><path d="M24 6v36M6 24h36M11 11c7 7 7 19 0 26M37 11c-7 7-7 19 0 26"/>',
  historie: '<path d="M9 42V12h7v6h5v-6h6v6h5v-6h7v30zM20 42V32a4 4 0 0 1 8 0v10"/>',
  vzhled: '<circle cx="13" cy="13" r="6"/><circle cx="13" cy="35" r="6"/><path d="M17.500 17L42 38M17.500 31L42 10"/>',
  jazyky: '<path d="M7 7h20a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H16l-7 6v-6H7a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z"/><path d="M35 17h6a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-1v6l-7-6h-8a4 4 0 0 1-4-4v-3"/>',
  plan: '<rect x="6" y="9" width="36" height="33" rx="4"/><path d="M6 18h36M15 5v8M33 5v8M16 30l5 5 10-10"/>',
};
/* Parts of the weekly hours in O[kkov].h: field, maths and science, languages and the rest, decided by the school. */
const TYDEN_POPIS = [["obor", "--b:var(--lo);--t:#06261f"], ["matika, vědy", "--b:var(--pole-v);--t:var(--pole-v-text)"], ["jazyky a ostatní", "--b:var(--hrana);--t:#060f12"], ["určí škola", "--b:var(--jemne);--t:var(--inkoust)"]];
const CESTA = { v: "maturita a pak další studium", o: "maturita a odbornost", u: "výuční list, bez jednotné zkoušky" };
const OKRUHY = [[15, "15 km"], [30, "30 km"], [60, "60 km"], [0, "celé Česko"]];
const KROKY = ["co-te-bavi", "smery", "skoly", "tri"], STRANKA = 8;

let PRUVODCE = null, SKOLY = null, NABIDKA, OBORY, PODLE, OBCE = null, zobrazeno = STRANKA, nalezeno = [];
const F = { veci: [], potom: "", smery: [], misto: null, okruh: 30, cela: false, body: null, tri: [], vim: [] };
try { const u = JSON.parse(localStorage.getItem("pruvodce-v1") || "{}"); for (const k of ["veci", "smery", "tri", "vim"]) if (Array.isArray(u[k])) F[k] = u[k].filter((x) => typeof x === "string"); } catch { /* starts empty */ }
const uloz = () => { try { localStorage.setItem("pruvodce-v1", JSON.stringify({ veci: F.veci, smery: F.smery, tri: F.tri, vim: F.vim })); } catch { /* private mode */ } };
const prepni = (pole, x) => { const i = pole.indexOf(x); if (i < 0) pole.push(x); else pole.splice(i, 1); };

/* ---------------------------------------------------------------- matching */
/* A field's weight for an activity: the longest code prefix wins. */
const vaha = (v, kod) => { let w = 0, d = -1; for (const [p, x] of Object.entries(v.m)) if (kod.startsWith(p) && p.length > d) { d = p.length; w = x; } return w; };
function korelace(u, r) {
  const mu = u.reduce((a, b) => a + b) / 6, mr = r.reduce((a, b) => a + b) / 6; let ur = 0, uu = 0, rr = 0;
  for (let i = 0; i < 6; i++) { ur += (u[i] - mu) * (r[i] - mr); uu += (u[i] - mu) ** 2; rr += (r[i] - mr) ** 2; }
  return uu && rr ? ur / Math.sqrt(uu * rr) : null;
}
const potomBody = (o) => F.potom === "studium" ? (o.g === "v" ? 0.5 : o.g === "u" ? -0.9 : o.k[6] === "L" ? -0.1 : 0.2)
  : F.potom === "prace" ? (o.g === "u" ? 0.5 : o.g === "v" ? -0.9 : o.k[6] === "L" ? 0.4 : 0.1) : 0;
/* Words that say what kind of field it is, not that two fields are the same ("Masér sportovní" is no copy of "Gymnázium se sportovní přípravou"). */
const OBECNA = new Set(["mechanik", "technik", "technika", "technologie", "sportovni", "sluzby", "cinnost", "operator", "zarizeni", "vyrobce", "vyroba",
  "zpracovani", "prace", "provoz", "ochrana", "stroju", "socialni", "informacni", "ekonomika", "rezim", "pokusneho", "overovani"]);
const slova = (o) => plain(o.n).split(/[^a-z]+/).filter((w) => w.length > 4 && !OBECNA.has(w));
/* An activity's O*NET profile in standard units, so that every tapped activity counts the same. */
const jednotky = (r) => { const m = r.reduce((a, b) => a + b) / 6, s = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / 6) || 1; return r.map((x) => (x - m) / s); };
/* A field that fewer than three tuition-free schools teach gets a card only when a tapped activity names its full code with weight 0.9 or more. */
const smiKartu = (o, moje) => o.skol >= 3 || moje.some((v) => (v.m[o.k] ?? 0) >= 0.9);
/* Up to four fields that fit the tapped things, never two alike, and one lesser-known neighbour; the O*NET profile only breaks ties between them.
   A field left out because a card of its kind is already there goes onto that card as a similar field (podobne, three at most).
   Every tapped thing is named on some card: if none is, its strongest field joins as an extra card, six cards at most; the rest is in chybi. */
function navrhni() {
  const moje = F.veci.map((i) => PRUVODCE.cinnosti.find((v) => v.i === i)).filter(Boolean);
  if (!moje.length) return { hlavni: [], jinde: null, chybi: [] };
  const u = [0, 1, 2, 3, 4, 5].map((t) => moje.reduce((n, v) => n + jednotky(v.r)[t], 0));
  const rad = OBORY.filter((o) => o.skol).map((o) => {
    const proc = moje.map((v) => [v, vaha(v, o.k)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    let z = proc.reduce((n, x) => n + x[1], 0);
    if (o.k === "79-41-K/41" && moje.length >= 4) z += 0.6;
    const r = o.r ? korelace(u, o.r) : null;
    return { o, proc: proc.filter((x) => x[1] >= 0.35).map((x) => x[0].kr), z, r, s: z + 0.3 * (r ?? 0.3) + 0.05 * Math.log2(o.skol) + potomBody(o), podobne: [] };
  });
  const projde = (x) => smiKartu(x.o, moje) && !(F.potom && potomBody(x.o) < -0.5);
  const hlavni = [], sk = {};
  for (const x of rad.filter((x) => x.z >= 0.45 && projde(x)).sort((a, b) => b.s - a.s)) {
    const g = x.o.k.slice(0, 2), w = slova(x.o);
    const kvuli = hlavni.find((h) => h.o.k.slice(0, 2) === g && h.o.g === x.o.g)
      || ((sk[g] || 0) >= 2 ? hlavni.find((h) => h.o.k.slice(0, 2) === g) : null)
      || hlavni.find((h) => slova(h.o).some((s) => w.includes(s)));
    if (kvuli) kvuli.podobne.push(x);
    else if (hlavni.length < 4) { sk[g] = (sk[g] || 0) + 1; hlavni.push(x); }
  }
  const chybi = [];
  for (const v of moje) {
    if (hlavni.some((h) => vaha(v, h.o.k) >= 0.35)) continue;
    const x = rad.filter((y) => vaha(v, y.o.k) >= 0.45 && projde(y) && !hlavni.includes(y)).sort((a, b) => vaha(v, b.o.k) - vaha(v, a.o.k) || b.s - a.s)[0];
    if (x && hlavni.length < 6) { for (const h of hlavni) h.podobne = h.podobne.filter((y) => y !== x); hlavni.push(x); } else chybi.push(v.kr);
  }
  for (const h of hlavni) h.podobne = h.podobne.sort((a, b) => b.o.skol - a.o.skol || abc.compare(a.o.n, b.o.n)).slice(0, 3);
  const vidim = new Set(hlavni.flatMap((x) => [x, ...x.podobne]).map((x) => x.o.k)), soused = (x) => moje.filter((v) => v.x.includes(x.o.k));
  const jinde = rad.filter((x) => !vidim.has(x.o.k) && soused(x).length && potomBody(x.o) > -0.5).map((x) => ({ ...x, proc: soused(x).map((v) => v.kr), j: (x.r ?? 0) + 0.2 * soused(x).length })).sort((a, b) => b.j - a.j)[0] || null;
  return { hlavni, jinde, chybi };
}
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin(((b.la - a.la) * r) / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(((b.lo - a.lo) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
/* Verdict against the stricter of the two years. Between 2025 and 2026 the lowest admitted score moved by more than 10 points in a fifth of the offers, hence the band of 10. */
const hranice = (p) => p.mn === undefined ? null : Math.max(p.mn, p.mn5 ?? 0);
function verdikt(p) {
  const h = hranice(p); if (h === null || F.body === null) return null;
  if (F.body >= h && (p.nk === 0 || (F.body >= h + 10 && F.body >= p.pr))) return ["rezerva", "s rezervou"];
  if (F.body >= h) return ["realne", "reálné"];
  return F.body >= h - 10 ? ["hrana", "na hraně"] : ["chybi", `chybělo by ${plural(Math.ceil(h - F.body), "bod", "body", "bodů", "bodu")}`];
}
const talent = (p) => p.k.startsWith("82") || p.k.startsWith("79-42");
const klic = (p) => [SKOLY[p.s].i, p.k, "d", p.z || ""].join("|");
/* [field, focus]. Some schools put another field's code into the focus ("23-56-H/01 Obráběč kovů" under Mechanik seřizovač); the code goes. */
const jmeno = (p) => { const z = (p.z || "").replace(/^\d\d-\d\d-[A-Z]\/\d\d\s*/, ""); return z && z !== PODLE[p.k].n ? [PODLE[p.k].n, z] : [PODLE[p.k].n]; };

/* ---------------------------------------------------------------- step 1 */
function krok1() {
  $("veci").replaceChildren(...PRUVODCE.cinnosti.map((v) => el("button", { type: "button", class: "vec", id: `vec-${v.i}`, "aria-pressed": String(F.veci.includes(v.i)),
    onclick: (e) => { prepni(F.veci, v.i); e.currentTarget.setAttribute("aria-pressed", String(F.veci.includes(v.i))); uloz(); lista(); trat(); } }, svg(OBRAZKY[v.i]), v.n)));
}

/* ---------------------------------------------------------------- step 2 */
function tyden(k) {
  const o = PRUVODCE.obory[k], nazvy = TYDEN_POPIS.map((x) => x[0]); if (!o?.h) return [];
  if (k.startsWith("79-42")) nazvy[0] = "sport";
  const cele = o.h.map(Math.floor), poradi = [0, 1, 2, 3].sort((a, b) => (o.h[b] % 1) - (o.h[a] % 1));
  for (let i = 0, zbyva = Math.round(o.h.reduce((a, b) => a + b)) - cele.reduce((a, b) => a + b); i < zbyva; i++) cele[poradi[i]]++; // whole hours that still add up
  const casti = o.h.map((x, i) => [nazvy[i], cele[i], x, TYDEN_POPIS[i][1]]).filter((x) => x[2]);
  const pozn = [o.v && `Praxe zabere zhruba ${plural(Math.round(o.v), "hodinu", "hodiny", "hodin")} týdně nebo víc.`, o.r && `K výuce patří příprava na řidičák ${o.r}.`,
    k.startsWith("79") && "Vědy jsou tu i dějepis a zeměpis."].filter(Boolean).join(" ");
  return [el("span", { class: "tise tyden-nad" }, "Hodin týdně"),
    el("span", { class: "tyden", role: "img", "aria-label": `Hodin týdně: ${casti.map(([n, x]) => `${n} ${x}`).join(", ")}` },
      casti.map(([n, x, h, barva]) => el("span", { style: `--h:${h};${barva}` }, el("i", {}, x), el("b", {}, n)))),
    pozn ? el("span", { class: "tise" }, pozn) : null];
}
/* Schools of a field nearby or in the whole country; tuition-free daytime offers only, like everything in the guide. */
const skolyOboru = (k, jen = () => true) => new Set(NABIDKA.filter((p) => p.k === k && p.c === 0 && jen(p) && (!F.misto || !F.okruh || SKOLY[p.s].km <= F.okruh)).map((p) => p.s));
const kolikSkol = (o) => F.misto && F.okruh ? `${plural(skolyOboru(o.k).size, "škola", "školy", "škol")} do ${F.okruh} km` : plural(o.skol, "škola", "školy", "škol");
/* Deadlines a single school sets itself (the military school), from terminy.csv; "Vojenská škola …: registrace" -> "registrace". */
const vlastniTerminy = (redizo) => PRUVODCE.terminy_skol.filter((t) => t.r === redizo);
const coSeDeje = (t) => t.n.includes(": ") ? t.n.slice(t.n.indexOf(": ") + 2) : t.n;
const kdyTermin = (t) => t.od === t.do ? den(t.do) : rozsah([t.od, t.do]);
function terminyOboru(k) {
  const skoly = [...new Set(NABIDKA.filter((p) => p.k === k && p.c === 0).map((p) => SKOLY[p.s].r))];
  return skoly.length && skoly.every((r) => vlastniTerminy(r).length) ? skoly.flatMap(vlastniTerminy) : [];
}
/* Topics of the tapped activities; with a field, only of those activities the field is linked to (weight 0.35 or more, as in "Sedí k tomu"),
   the most closely linked first. */
const temataMych = (k) => [...new Set(F.veci.map((i) => PRUVODCE.cinnosti.find((v) => v.i === i))
  .filter((v) => v && (!k || vaha(v, k) >= 0.35)).sort((a, b) => (k ? vaha(b, k) - vaha(a, k) : 0)).flatMap((v) => v.tm || []))];
function kartaSmeru(x, uvod, proc) {
  const o = x.o, info = PRUVODCE.obory[o.k] || {}, let_ = o.g === "u" ? 3 : 4;
  const kolik = F.misto && F.okruh ? kolikSkol(o) : plural(o.skol, "škola bez školného", "školy bez školného", "škol bez školného");
  const temata = temataMych(o.k).map((t) => [t, skolyOboru(o.k, (p) => (p.t || []).includes(t)).size]).filter((x) => x[1])
    .map(([t, n]) => `${PRUVODCE.temata[t]} v názvu zaměření: ${plural(n, "škola", "školy", "škol")}${F.misto && F.okruh ? ` do ${F.okruh} km` : ""}.`);
  const terminy = terminyOboru(o.k);
  const karta = el("button", { type: "button", class: `smer g-${o.g}`, "aria-pressed": String(F.smery.includes(o.k)), "data-k": o.k,
    onclick: (e) => { prepni(F.smery, o.k); e.currentTarget.setAttribute("aria-pressed", String(F.smery.includes(o.k))); uloz(); lista(); trat(); } },
    uvod ? el("span", { class: "nadpisek" }, uvod) : null,
    el("span", { class: "jmeno" }, o.n, el("span", { class: "fajfka" }, svg(FAJFKA))),
    el("span", { class: "usek" }, el("i", { style: `--let:${let_}` }), `${plural(let_, "rok", "roky", "let")}, ${CESTA[o.g]}`),
    info.p ? el("span", {}, info.p) : null, tyden(o.k),
    temata.length ? el("span", { class: "tema" }, temata.join(" ")) : null,
    terminy.length ? el("span", { class: "pozor" }, `Vlastní termíny školy: ${terminy.map((t) => `${coSeDeje(t)} ${kdyTermin(t)}`).join(", ")}.`) : null,
    el("span", { class: "proc tise" }, proc ? `${proc}. ` : "", `Učí ho ${kolik}.`));
  if (!x.podobne?.length) return el("div", { class: "smer-obal" }, karta);
  return el("div", { class: "smer-obal" }, karta, el("div", { class: "podobne" }, el("span", { class: "tise" }, "Podobné obory:"),
    x.podobne.map((y) => el("button", { type: "button", class: "cip", "aria-pressed": String(F.smery.includes(y.o.k)), "data-k": y.o.k,
      onclick: (e) => { prepni(F.smery, y.o.k); e.currentTarget.setAttribute("aria-pressed", String(F.smery.includes(y.o.k))); uloz(); lista(); trat(); } },
      el("span", { class: "fajfka" }, svg(FAJFKA)), y.o.n, el("small", {}, kolikSkol(y.o))))));
}
const seznamCs = new Intl.ListFormat("cs", { style: "long", type: "conjunction" });
function krok2() {
  const { hlavni, jinde, chybi } = navrhni(), karty = hlavni.map((x) => kartaSmeru(x, "", x.proc.length ? `Sedí k tomu, co tě baví: ${x.proc.join(", ")}` : "Baví tě od všeho něco"));
  if (jinde) karty.push(kartaSmeru(jinde, "Tohle by tě možná nenapadlo", `Blízko k tomu má ${jinde.proc.join(", ")}`));
  const videt = new Set([...hlavni.flatMap((x) => [x, ...x.podobne]), jinde].filter(Boolean).map((x) => x.o.k));
  for (const k of F.smery) if (!videt.has(k) && PODLE[k]) karty.unshift(kartaSmeru({ o: PODLE[k] }, "", ""));
  $("smery").replaceChildren(...karty);
  $("chybi").hidden = !chybi.length; $("chybi").textContent = chybi.length ? `Bez karty zůstalo: ${seznamCs.format(chybi)}. Obor k tomu najdeš vyhledáváním níž.` : "";
  $("smery-nadpis").textContent = karty.length ? "Kam to může vést" : "Jaký obor hledáš?"; $("smery-popis").hidden = !karty.length; $("obor-popis").textContent = karty.length ? "Chybí ti tu něco?" : "Název nebo jeho část";
  $("potom-obal").hidden = !hlavni.length;
  $("potom").replaceChildren(...[["studium", "studovat"], ["prace", "pracovat"], ["", "nevím"]].map(([i, n]) => el("button", { type: "button", "aria-pressed": String(F.potom === i),
    onclick: () => { F.potom = i; krok2(); } }, n)));
}
function hledejObor() {
  const q = plain($("obor").value.trim());
  $("obor-seznam").replaceChildren(...(q.length < 2 ? [] : OBORY.filter((o) => o.skol && plain(o.n).includes(q)).sort((a, b) => b.skol - a.skol).slice(0, 5).map((o) => el("button", { type: "button",
    onclick: () => { if (!F.smery.includes(o.k)) F.smery.push(o.k); uloz(); $("obor").value = ""; hledejObor(); krok2(); lista(); trat(); $("smery").firstElementChild.scrollIntoView({ block: "center" }); } }, o.n, el("small", {}, `, ${plural(o.skol, "škola", "školy", "škol")}`)))));
}

/* ---------------------------------------------------------------- step 3 */
function nastavMisto(o) { F.misto = { n: o[0], la: o[2], lo: o[3] }; F.cela = false; if (!F.okruh) F.okruh = 30; for (const s of SKOLY) s.km = km(F.misto, s); }
async function hledejMisto() {
  const q = plain($("misto").value.trim());
  OBCE ??= (await (await fetch("../data/obce.json")).json()).map((o) => [...o, plain(o[0])]);
  const skol = (o) => SKOLY.reduce((n, s) => n + (s.o === o[0]), 0);
  $("misto-seznam").replaceChildren(...(q.length < 2 ? [] : OBCE.filter((o) => o[4].startsWith(q)).sort((a, b) => a[4].length - b[4].length || skol(b) - skol(a)).slice(0, 5).map((o) => el("button", { type: "button",
    onclick: () => { nastavMisto(o); krok3(); $("misto-seznam").replaceChildren(); $("zmenit").focus({ preventScroll: true }); } }, o[0], el("small", {}, o[1] ? `, okres ${o[1]}` : "")))));
}
function najdi() {
  const skoly = new Map();
  for (const p of NABIDKA) {
    const s = SKOLY[p.s];
    if (p.c !== 0 || !F.smery.includes(p.k) || (F.misto && F.okruh && s.km > F.okruh)) continue;
    if (!skoly.has(p.s)) skoly.set(p.s, { s, i: p.s, p: [] }); skoly.get(p.s).p.push(p);
  }
  return [...skoly.values()].sort((a, b) => (F.misto ? a.s.km - b.s.km : 0) || abc.compare(a.s.o, b.s.o) || abc.compare(a.s.n, b.s.n));
}
const zaBody = (p) => {
  const h = hranice(p), v = verdikt(p);
  if (h === null) return el("p", { class: "popisek" }, talent(p) ? "talentová zkouška" : p.k[6] === "H" ? "bez jednotné zkoušky" : "body přijatých neznáme",
    el("b", {}, p.nk === 0 ? `${PRUVODCE.rok}: místo pro všechny` : p.u ? `${plural(p.u, "přihláška", "přihlášky", "přihlášek", "přihlášky")} na místo` : ""));
  return el("p", { class: "popisek" }, `stačilo ${p.mn5 !== undefined ? `${cz.format(p.mn5)} a ` : ""}${cz.format(p.mn)} bodů`, v ? el("b", { class: v[0] }, v[1]) : null);
};
const pas = (p) => { const h = hranice(p); return h === null ? null : el("div", { class: "pas", "aria-hidden": "true", style: `--od:${Math.min(p.mn, p.mn5 ?? p.mn)};--do:${h}` }, el("i", { class: "brali" }), el("i", { class: "hranice" }), el("i", { class: "ty" })); };
function tlacitko(p) {
  const k = klic(p), je = F.tri.includes(k);
  return el("button", { type: "button", class: "pridat", "aria-pressed": String(je), "aria-label": `${je ? "Vyřadit" : "Přidat"}: ${jmeno(p).join(", ")}, ${SKOLY[p.s].n}`,
    onclick: (e) => {
      const stejne = F.tri.map((x) => PODLE_KLICE.get(x)).filter((x) => x && talent(x) === talent(p)).length;
      if (!je && stejne >= (talent(p) ? 2 : 3)) { zprava(talent(p) ? "S talentovkou smíš mít jen dva obory." : "Máš plno. Něco vyřaď."); return; }
      prepni(F.tri, k); uloz(); e.currentTarget.replaceWith(tlacitko(p)); lista(); trat();
    } }, je ? svg(FAJFKA) : "+");
}
/* Topic chips of one offer, leaving out a topic whose name the focus already says word for word. */
const stitky = (p) => (p.t || []).map((t) => PRUVODCE.temata[t]).filter((n) => !plain(jmeno(p)[1]).includes(plain(n)));
function kartaSkoly(r) {
  const s = r.s;
  const bydleni = s.d ? `vlastní, ${plural(s.d, "lůžko", "lůžka", "lůžek")}` : s.dk < 1 ? "do 1 km" : `nejbližší ${cz.format(Math.round(s.dk))} km`;
  const terminy = vlastniTerminy(s.r);
  return el("li", { class: "skola" }, el("div", { class: "skola-hlava" }, el("h2", {}, s.n), F.misto ? el("span", {}, `${cz.format(Math.round(s.km))}\u00a0km`) : null),
    terminy.length ? el("p", { class: "pozor" }, `Vlastní termíny: ${terminy.map((t) => `${coSeDeje(t)} ${kdyTermin(t)}`).join(", ")}.`) : null,
    el("ul", {}, r.p.map((p) => el("li", { class: `nabidka g-${PODLE[p.k].g}` }, el("div", {}, el("p", { class: "co" }, jmeno(p)[0], jmeno(p)[1] ? el("small", {}, ` ${jmeno(p)[1]}`) : null),
      stitky(p).length ? el("p", { class: "stitky" }, stitky(p).map((n) => el("span", {}, n))) : null, pas(p), zaBody(p)), tlacitko(p)))),
    el("details", {}, el("summary", {}, "Víc o škole"), el("dl", {}, r.p.flatMap((p) => [el("dt", {}, jmeno(p).join(", ")), el("dd", {}, `${plural(p.m, "místo", "místa", "míst")}${p.u === undefined ? "" : `, ${plural(p.u, "přihláška", "přihlášky", "přihlášek", "přihlášky")} na jedno`}`)]),
      el("dt", {}, "Internát"), el("dd", {}, bydleni)),
      el("p", { class: "odkazy" }, el("a", { href: s.w || `https://duckduckgo.com/?q=${encodeURIComponent(s.n)}` }, s.w ? "Web školy" : "Najít web"), el("a", { href: `https://www.stredniskoly.cz/skola/${s.r}.html` }, "Dny otevřených dveří"),
        [...new Set(r.p.map((p) => p.k))].filter((k) => PRUVODCE.obory[k]?.u).map((k) => el("a", { href: PRUVODCE.obory[k].u }, `Co se učí: ${PODLE[k].n}`)))));
}
function seznam() {
  $("seznam").classList.toggle("bez-bodu", F.body === null); $("seznam").style.setProperty("--body", F.body ?? 0);
  $("seznam").replaceChildren(...nalezeno.slice(0, zobrazeno).map(kartaSkoly)); $("dalsi").hidden = nalezeno.length <= zobrazeno;
}
const maHranici = (r) => r.p.some((p) => hranice(p) !== null);
/* One sentence that answers the last tap: how many schools, where the points would have been enough, and what is missing nearby. */
function souhrn() {
  const n = nalezeno.length, kde = F.misto && F.okruh ? ` do ${F.okruh} km` : "", casti = [];
  if (!n) {
    const nej = F.misto ? Math.min(...NABIDKA.filter((p) => p.c === 0 && F.smery.includes(p.k)).map((p) => SKOLY[p.s].km)) : Infinity;
    const dal = OKRUHY.find(([k]) => k >= nej || !k);
    $("souhrn").replaceChildren(...(Number.isFinite(nej) ? [`Do ${F.okruh} km nic není. Nejbližší škola je ${cz.format(Math.ceil(nej))}\u00a0km daleko. `, el("button", { type: "button", class: "odkaz", onclick: () => { F.okruh = dal[0]; krok3(); } }, dal[0] ? `Ukázat do ${dal[1]}` : "Ukázat celé Česko")] : ["Bez školného to nikdo neučí. Přidej další směr."]));
    return;
  }
  const b = nalezeno.filter(maHranici).length, s = F.body === null ? 0 : nalezeno.filter((r) => r.p.some((p) => verdikt(p)?.[0] === "rezerva")).length;
  if (!b) casti.push(nalezeno.every((r) => r.p.every((p) => p.k[6] === "H" || p.k.startsWith("82"))) ? "Jednotná zkouška se tu nedělá, rozhodují podmínky školy." : "Kolik bodů stačilo, tu neznáme.");
  else if (F.body !== null) {
    const doZkousek = zaDni(PRUVODCE.terminy.jpz[0]);
    const stacilo = `${plural(F.body, "bod", "body", "bodů")} by v letech ${PRUVODCE.rok_pred} a ${PRUVODCE.rok} s rezervou ${F.body === 1 ? "stačil" : F.body > 1 && F.body < 5 ? "stačily" : "stačilo"}`;
    if (b < n) casti.push(`Body přijatých známe u ${b} z nich.`);
    casti.push(s ? `${stacilo}${b === 1 ? "" : s === b && b === n ? " na všechny" : ` na ${s} z nich`}.` : `S rezervou by to zatím nevyšlo nikde.${doZkousek > 0 ? ` Do zkoušek zbývá ${plural(doZkousek, "den", "dny", "dní")}.` : ""}`);
  }
  for (const t of temataMych()) {
    const m = nalezeno.filter((r) => r.p.some((p) => (p.t || []).includes(t))).length;
    if (m) casti.push(`${PRUVODCE.temata[t]} v názvu zaměření: ${m === n ? (n === 1 ? "ano" : "u všech") : `u ${m} z nich`}.`);
  }
  const chybi = F.smery.filter((k) => !nalezeno.some((r) => r.p.some((p) => p.k === k))).map((k) => PODLE[k].n);
  if (chybi.length) casti.push(`${F.misto && F.okruh ? "V okolí" : "Bez školného"} není: ${chybi.join(", ")}.`);
  $("souhrn").replaceChildren(el("b", {}, plural(n, "škola", "školy", "škol")), `${kde}. ${casti.join(" ")}`);
}
function posuvnik() {
  $("body-cislo").textContent = F.body ?? "?"; $("body").value = F.body ?? 50; $("body").style.setProperty("--p", F.body ?? 50);
  if (F.body !== null) $("body-popis").textContent = `Oranžová tečka jsi ty. Šedý kousek ukazuje, kolik bodů stačilo v letech ${PRUVODCE.rok_pred} a ${PRUVODCE.rok}.`;
}
function krok3() {
  const ma = F.misto || F.cela;
  $("co-hledam").textContent = F.smery.map((k) => PODLE[k].n).join(", ");
  $("vysledky").hidden = $("odkud").hidden = !ma; $("misto-panel").hidden = ma;
  $("odkud-text").textContent = F.misto ? `Z obce ${F.misto.n}` : "Celé Česko"; $("okruh").parentElement.hidden = !F.misto;
  if (!ma) return;
  $("okruh").replaceChildren(...OKRUHY.filter(([k]) => F.misto || !k).map(([k, n]) => el("button", { type: "button", "aria-pressed": String((F.misto ? F.okruh : 0) === k), onclick: () => { F.okruh = k; krok3(); } }, n)));
  zobrazeno = STRANKA; nalezeno = najdi(); $("body-panel").hidden = !nalezeno.some(maHranici); posuvnik(); seznam(); souhrn();
}

/* ---------------------------------------------------------------- step 4 */
const MESICE = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];
const den = (d) => `${Number(d.slice(8))}. ${MESICE[d.slice(5, 7) - 1]}`;
const rozsah = ([a, b]) => a.slice(0, 7) !== b.slice(0, 7) ? `${den(a)} až ${den(b)}` : `${Number(a.slice(8))}. ${b.slice(8) - a.slice(8) === 1 ? "a" : "až"} ${den(b)}`;
const zaDni = (d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(`${d}T00:00:00`) - t) / 864e5); };
let PODLE_KLICE = new Map();
function krok4() {
  const moje = F.tri.map((k) => PODLE_KLICE.get(k)).filter(Boolean), posun = (i, o) => { const [x] = F.tri.splice(i, 1); F.tri.splice(i + o, 0, x); uloz(); krok4(); };
  const mista = moje.map((p, i) => { const s = SKOLY[p.s], v = verdikt(p), h = hranice(p);
    return el("div", { class: "misto" }, el("span", { class: "cislo" }, i + 1), el("div", {}, el("h2", {}, jmeno(p)[0]), el("p", { class: "tise" }, [...jmeno(p).slice(1), s.n].join(", ")),
      el("p", { class: "popisek" }, h === null ? (talent(p) ? "talentová zkouška" : "bez jednotné zkoušky") : `stačilo ${p.mn5 !== undefined ? `${cz.format(p.mn5)} a ` : ""}${cz.format(p.mn)} bodů`, v ? el("b", { class: v[0] }, v[1]) : null)),
      el("div", { class: "ovl" }, el("button", { type: "button", disabled: !i, "aria-label": `Posunout výš: ${jmeno(p).join(", ")}`, onclick: () => posun(i, -1) }, "výš"), el("button", { type: "button", disabled: i === moje.length - 1, "aria-label": `Posunout níž: ${jmeno(p).join(", ")}`, onclick: () => posun(i, 1) }, "níž"),
        el("button", { type: "button", "aria-label": `Vyřadit: ${jmeno(p).join(", ")}`, onclick: () => { F.tri.splice(i, 1); uloz(); krok4(); lista(); trat(); } }, "vyřadit"))); });
  const bez = moje.filter((p) => !talent(p)).length;
  for (let i = bez; i < 3; i++) mista.push(el("button", { type: "button", class: "misto", onclick: () => jdi(F.smery.length ? 3 : 1) }, el("span", { class: "cislo" }, moje.length + i - bez + 1), el("span", {}, i === bez ? "Volné místo. Najdi sem školu." : "Volné místo")));
  $("tri").replaceChildren(...mista);

  const rady = [];
  for (let i = 0; i < moje.length - 1 && !rady.length; i++) for (let j = i + 1; j < moje.length; j++) { const a = hranice(moje[i]), b = hranice(moje[j]);
    const par = `${F.tri[i]}>${F.tri[j]}`;
    if (a !== null && b !== null && b - a >= 10 && !F.vim.includes(par)) { rady.push(el("div", { class: "rada" }, el("p", {}, `Na ${j + 1}. místo bylo těžší se dostat než na ${i + 1}. (${cz.format(b)} proti ${cz.format(a)} bodům). Vezmou tě jen na jedno, na první, které vyjde. Co chceš víc?`),
      el("div", { class: "volby" }, el("button", { type: "button", onclick: () => { const [x] = F.tri.splice(j, 1); F.tri.splice(i, 0, x); uloz(); krok4(); } }, `${j + 1}. místo, dej ho výš`), el("button", { type: "button", onclick: () => { F.vim.push(par); uloz(); krok4(); } }, `${i + 1}. místo, nech to tak`)))); break; } }
  if (moje.length && F.body !== null && moje.some((p) => hranice(p) !== null) && !moje.some((p) => verdikt(p)?.[0] === "rezerva" || (hranice(p) === null && p.nk === 0))) rady.push(el("div", { class: "rada" }, el("p", {}, "Nic z toho zatím není s rezervou. Přidej jedno místo, kam by ti body z posledních dvou let stačily, klidně až na konec.")));
  $("rady").replaceChildren(...rady); $("podrobnosti").hidden = !moje.length;

  const kdy = (a, b, n) => { const x = zaDni(a), y = zaDni(b); return y < 0 ? `${n}, už bylo` : x <= 0 ? `${n}, právě teď` : `${n}, za ${plural(x, "den", "dny", "dní")}`; };
  const { kriteria, prihlasky, jpz } = PRUVODCE.terminy;
  const skoly = [...new Map(moje.map((p) => [p.s, SKOLY[p.s]])).values()];
  const datum = [ // [start, item], in the order of the calendar; the military school's own deadlines fall between the common ones
    [kriteria[0], el("li", {}, el("b", {}, "Školy zveřejní letošní podmínky"), el("span", { class: "kdy" }, kdy(kriteria[1], kriteria[1], `do ${den(kriteria[1])}`)), `Body a počty míst, které tu vidíš, jsou z roku ${PRUVODCE.rok}. Mrkni, co je letos jinak.`)],
    [prihlasky[0], el("li", {}, el("b", {}, "Rodič podá přihlášku"), el("span", { class: "kdy" }, kdy(...prihlasky, rozsah(prihlasky))), zaDni(prihlasky[1]) < 0 ? "Termín prvního kola skončil, pořadí už změnit nejde. Volná místa nabízí druhé kolo." : "Po tomhle termínu už pořadí změnit nejde.")],
    ...(moje.some((p) => p.k[6] !== "H" && (!talent(p) || p.k.startsWith("79"))) ? [[jpz[0], el("li", {}, el("b", {}, "Přijímačky"), el("span", { class: "kdy" }, kdy(...jpz, rozsah(jpz))), "Píšeš je dvakrát a počítá se lepší výsledek z každého předmětu.")]] : []),
    ...skoly.flatMap((s) => vlastniTerminy(s.r)).map((t) => [t.od, el("li", {}, el("b", {}, t.n), el("span", { class: "kdy" }, kdy(t.od, t.do, t.od === t.do ? `do ${den(t.do)}` : rozsah([t.od, t.do]))), t.p)])];
  $("ted").hidden = !moje.length;
  $("ted").replaceChildren(el("h2", {}, "Co teď"), el("ol", {},
    el("li", {}, el("b", {}, "Běž se tam podívat"), el("span", { class: "kdy" }, "dny otevřených dveří podle katalogu Stredniskoly.cz"), el("p", { class: "odkazy" }, skoly.map((s) => el("a", { href: `https://www.stredniskoly.cz/skola/${s.r}.html` }, s.n)))),
    datum.sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1])),
    el("div", { class: "ptej" }, el("h2", {}, "Na co se tam zeptat"), el("ul", {}, el("li", {}, "Kolik hodin týdně jste v dílně nebo v laborce?"), el("li", {}, "Kolik lidí odejde během prváku?"), el("li", {}, "Někoho, kdo tam chodí: co tě tu baví a co ne?"))));
}
async function kopiruj() {
  const { prihlasky } = PRUVODCE.terminy;
  const moje = F.tri.map((k) => PODLE_KLICE.get(k)).filter(Boolean);
  const vlastni = [...new Set(moje.map((p) => SKOLY[p.s].r))].flatMap(vlastniTerminy);
  const text = ["Moje volby na střední (pořadí do přihlášky):", ...moje.map((p, i) => { const s = SKOLY[p.s]; return `${i + 1}. ${jmeno(p).join(", ")} (${p.k})\n   ${s.n}${s.w ? `\n   ${s.w}` : ""}`; }), "",
    zaDni(prihlasky[1]) < 0 ? `První kolo přihlášek skončilo ${den(prihlasky[1])} ${prihlasky[1].slice(0, 4)}.` : `Přihlášku podává rodič ${rozsah(prihlasky)} ${prihlasky[1].slice(0, 4)} na dipsy.gov.cz. Některé obory chtějí posudek od lékaře.`,
    ...vlastni.map((t) => `${t.n} ${t.od === t.do ? `do ${den(t.do)}` : rozsah([t.od, t.do])} ${t.do.slice(0, 4)}. ${t.p}`),
    `Podrobnosti: ${new URL("../#prihlaska", location.href).href}`].join("\n");
  try { await navigator.clipboard.writeText(text); zprava("Zkopírováno. Pošli to rodičům."); } catch { zprava("Prohlížeč kopírování nepovolil."); }
}

/* Hands the chosen fields over to "Můj výběr" of the main page (same key format there). It only adds, never removes or reorders. */
function predej() {
  try {
    const ulozeno = JSON.parse(localStorage.getItem("vyber-v1") || "[]"), vyber = Array.isArray(ulozeno) ? ulozeno : [];
    localStorage.setItem("vyber-v1", JSON.stringify([...vyber, ...F.tri.filter((k) => !vyber.includes(k))]));
  } catch { /* private mode: the main page opens without them */ }
}

/* ---------------------------------------------------------------- frame */
let krok = 1, zpravaCas;
const lze = (n) => n === 1 || n === 4 || (n === 2 ? F.veci.length > 0 || F.smery.length > 0 || krok === 2 : F.smery.length > 0);
function trat() {
  const hotovo = [F.veci.length > 0, F.smery.length > 0, F.tri.length > 0, F.tri.length >= 3];
  [...$("trat").children].forEach((li, i) => { const b = li.firstElementChild; li.className = hotovo[i] && i + 1 !== krok ? "dojeto" : i + 1 < krok ? "dojeto" : ""; b.disabled = !lze(i + 1); if (i + 1 === krok) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
}
function lista() {
  const t = $("lista-text"), b = $("hlavni"); clearTimeout(zpravaCas);
  const n = [F.veci.length, F.smery.length][krok - 1];
  if (krok === 1) { t.textContent = n ? plural(n, "věc", "věci", "věcí") : "Zatím nic"; b.textContent = SKOLY ? "Ukaž směry" : "Načítám obory"; b.disabled = !n || !SKOLY; b.onclick = () => jdi(2); }
  else if (krok === 2) { t.textContent = n ? plural(n, "směr", "směry", "směrů") : "Zatím nic"; b.textContent = "Ukaž školy"; b.disabled = !n; b.onclick = () => jdi(3); }
  else if (krok === 3) { const c = F.tri.length; t.replaceChildren(el("div", { class: "pozice", role: "img", "aria-label": `Vybráno ${c} ze 3` }, [1, 2, 3].map((i) => el("i", { class: i <= c ? "plno" : "" }, i)))); b.textContent = "Tvoje tři"; b.disabled = !c; b.onclick = () => jdi(4); }
  else { t.textContent = ""; b.textContent = "Zkopírovat pro rodiče"; b.disabled = !F.tri.length; b.onclick = kopiruj; }
}
function zprava(text) { lista(); $("lista-text").textContent = text; zpravaCas = setTimeout(lista, 2600); }
const jdi = (n) => { if (KROKY[n - 1] === location.hash.slice(1)) ukaz(); else location.hash = KROKY[n - 1]; };
function ukaz(prvni) {
  const n = KROKY.indexOf(location.hash.slice(1)) + 1 || 1; krok = SKOLY || n === 1 ? n : 1;
  if (krok === 3 && !F.smery.length) krok = 1;
  for (let i = 1; i <= 4; i++) $(`krok-${i}`).hidden = i !== krok;
  [krok1, krok2, krok3, krok4][krok - 1](); lista(); trat();
  if (!prvni) { scrollTo({ top: 0, behavior: "instant" }); $(`krok-${krok}`).querySelector("h1").focus({ preventScroll: true }); }
}
async function start() {
  const nacti = async (n) => { const r = await fetch(`../data/${n}.json`); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json(); };
  const data = Promise.all(["skoly", "programy", "obory"].map(nacti)); data.catch(() => {});
  PRUVODCE = await nacti("pruvodce");
  [1, 2, 3, 4].forEach((i) => { const b = $(`st-${i}`); b.prepend(el("i")); b.addEventListener("click", () => jdi(i)); });
  $("vim").addEventListener("click", () => { if (!SKOLY) return; jdi(2); setTimeout(() => $("obor").focus(), 60); });
  $("obor").addEventListener("input", hledejObor); $("misto").addEventListener("input", hledejMisto);
  $("zmenit").addEventListener("click", () => { F.misto = null; F.cela = false; F.okruh = 30; $("misto").value = ""; krok3(); $("misto").focus(); });
  $("cela").addEventListener("click", () => { F.cela = true; F.misto = null; krok3(); });
  for (const u of ["input", "pointerup"]) $("body").addEventListener(u, (e) => { if (F.body === Number(e.target.value)) return; F.body = Number(e.target.value); posuvnik(); seznam(); souhrn(); });
  $("dalsi").addEventListener("click", () => { zobrazeno += STRANKA; seznam(); });
  $("podrobnosti-odkaz").addEventListener("click", predej);
  for (const x of document.querySelectorAll("[data-roky]")) x.textContent = `${PRUVODCE.rok_pred} a ${PRUVODCE.rok}`;
  addEventListener("hashchange", () => ukaz()); ukaz(true);
  priprav(...await data);
  ukaz(true);
}
/* What the guide shows of the shared files: daytime offers open after grade 9 and, for every field, how many tuition-free schools teach it. */
function priprav(skoly, programy, obory) {
  OBORY = obory.filter((o) => "vou".includes(o.g)); PODLE = Object.fromEntries(OBORY.map((o) => [o.k, o]));
  NABIDKA = programy.filter((p) => p.o && p.f === "d" && p.v !== 2 && PODLE[p.k]);
  SKOLY = skoly; PODLE_KLICE = new Map(NABIDKA.map((p) => [klic(p), p]));
  const mn = {}; for (const p of NABIDKA) if (p.c === 0) (mn[p.k] ??= new Set()).add(p.s); for (const o of OBORY) o.skol = mn[o.k]?.size || 0;
  F.smery = F.smery.filter((k) => PODLE[k]); F.tri = F.tri.filter((k) => PODLE_KLICE.has(k));
}
start().catch((e) => { console.error(e); $("lista-text").textContent = "Data se nenačetla. Obnov stránku."; });
