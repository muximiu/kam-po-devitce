/* Kam po devítce: filters, map and lists over data/*.json (built by infra/build_web.py). No libraries.
   State lives in F; the visitor's selection is the only thing stored (localStorage, key "vyber-v1"). */
"use strict";

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElementNS(attrs.svg ? "http://www.w3.org/2000/svg" : "http://www.w3.org/1999/xhtml", tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "svg" || v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== ""));
  return node;
};
const plain = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const cz = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
const collator = new Intl.Collator("cs");
/* Czech plural: 1 / 2-4 / 5+; a decimal takes the genitive singular. */
const plural = (n, one, few, many, decimal) => {
  const r = Math.round(n * 10) / 10;
  return `${cz.format(r)} ${!Number.isInteger(r) ? decimal || few : r === 1 ? one : r > 1 && r < 5 ? few : many}`;
};
const web = (url) => url && /^https?:\/\//.test(url) ? url : null;

const FORMY = {
  d: ["denní", "Výuka každý den v pětidenním týdnu."],
  v: ["večerní", "Pravidelně několikrát týdně, 10 až 18 hodin týdně, zpravidla odpoledne a večer."],
  k: ["dálková", "Samostatné studium s konzultacemi, 200 až 220 konzultačních hodin za školní rok."],
  o: ["distanční", "Samostatné studium převážně nebo zcela přes počítač, případně s individuálními konzultacemi."],
  m: ["kombinovaná", "Střídá se denní a některá jiná forma."],
};
const TYPY = [
  ["R", "Praktický", "Pracovat rukama, s nářadím, stroji, zvířaty nebo venku."],
  ["I", "Zkoumavý", "Přicházet věcem na kloub, počítat, dělat pokusy."],
  ["A", "Tvořivý", "Kreslit, psát, hrát, navrhovat, vymýšlet."],
  ["S", "Sociální", "Pomáhat lidem, učit, starat se, naslouchat."],
  ["E", "Podnikavý", "Přesvědčovat, vést ostatní, prodávat, organizovat."],
  ["C", "Systematický", "Mít věci v pořádku, pracovat s údaji a podle postupů."],
];
const SKUPINY_CEST = [
  ["distancni", "Studium na dálku a z domova", "Školy, které do distanční, dálkové nebo individuální podoby studia berou i žáky po 9. třídě, nebo ji mají v rejstříku. Údaje jsou tvrzení škol."],
  ["alternativni", "Jiný způsob výuky", "Waldorfské, Montessori, projektové a svobodné střední školy."],
];
const STRANKA = 25;
let SKOLY, PROGRAMY, OBORY, DOMOVY, META, MAPA, OBCE = null;
let vysledek = [], zobrazeno = STRANKA, rozbalene = new Set();

const vychozi = () => ({
  oblasti: [], temata: [], typy: {}, jenSedi: false, cesty: ["v", "o", "u"], misto: null, okruh: 30, kraj: "", dm: false, cena: "0",
  forma: "", vyjezdy: "", snadne: false, znevyhodneni: false, nenabizene: false, text: "", razeni: "auto",
});
let F = vychozi();

/* ------------------------------------------------------------------ selection (stored in this browser only) */
const klic = (p) => [SKOLY[p.s].i, p.k, p.f, p.z || ""].join("|");
let vyber = [];
function nactiVyber() {
  try { vyber = JSON.parse(localStorage.getItem("vyber-v1") || "[]").filter((k) => typeof k === "string"); } catch { vyber = []; }
}
function ulozVyber() {
  try { localStorage.setItem("vyber-v1", JSON.stringify(vyber)); } catch { /* private mode: the selection lasts for this visit */ }
  $("pocet-vyber").textContent = vyber.length;
}

/* ------------------------------------------------------------------ stays abroad: s.v comes from stays_abroad() in build_web.py
   a accreditation (call year), p latest project call, n stays of pupils 15-19 in 2022-2024, of it s work placements and m a month or longer,
   x stays without an age, t top countries, g German partner schools, url the school's own page */
const VYJEZDY = {
  erasmus: ["v programu Erasmus+", (v) => v.a || v.p || v.n || v.x],
  staz: ["s odbornou stáží v cizině", (v) => v.s],
  mesic: ["s pobytem aspoň na měsíc", (v) => v.m],
  nemecko: ["se společným projektem s německou školou", (v) => v.g],
};
const ZEME = { AT: "do Rakouska", BE: "do Belgie", BG: "do Bulharska", CH: "do Švýcarska", CY: "na Kypr", DE: "do Německa", DK: "do Dánska", EE: "do Estonska",
  EL: "do Řecka", ES: "do Španělska", FI: "do Finska", FR: "do Francie", HR: "do Chorvatska", HU: "do Maďarska", ID: "do Indonésie", IE: "do Irska",
  IN: "do Indie", IS: "na Island", IT: "do Itálie", JP: "do Japonska", LT: "do Litvy", LU: "do Lucemburska", LV: "do Lotyšska", MK: "do Severní Makedonie",
  MT: "na Maltu", NL: "do Nizozemska", NO: "do Norska", PH: "na Filipíny", PL: "do Polska", PT: "do Portugalska", RO: "do Rumunska", SE: "do Švédska",
  SI: "do Slovinska", SK: "na Slovensko", TR: "do Turecka", UK: "do Británie", US: "do USA" };
const jezdi = (s, druh) => Boolean(s.v && VYJEZDY[druh][1](s.v));
function vyjezdyText(s) {
  const v = s.v, vety = [];
  if (!v) return "";
  if (v.a) vety.push(`Erasmus+ s akreditací z výzvy ${v.a}${v.p ? `, poslední projekt z výzvy ${v.p}` : ""}`);
  else if (v.p) vety.push(`Erasmus+, poslední projekt z výzvy ${v.p}`);
  if (v.n) {
    const druhy = [v.s ? (v.s === v.n ? (v.n === 1 ? "odborná stáž" : "jen odborné stáže") : `z toho ${plural(v.s, "odborná stáž", "odborné stáže", "odborných stáží")}`) : "", v.m ? `${cz.format(v.m)} aspoň na měsíc` : ""];
    const [prvni, druha] = (v.t || []).map((z) => ZEME[z] || z);
    const kam = druha ? `nejvíc ${prvni} a ${druha.split(" ")[0] === prvni.split(" ")[0] ? druha.replace(/^\S+ /, "") : druha}` : prvni;
    vety.push([`V letech 2022–2024: ${plural(v.n, "výjezd žáka", "výjezdy žáků", "výjezdů žáků")} ve věku 15–19 let`, ...druhy, kam].filter(Boolean).join(", "));
  }
  if (v.x && (v.x >= 5 || !v.n)) vety.push(`${v.n ? "K tomu" : "V letech 2022–2024:"} ${plural(v.x, "výjezd", "výjezdy", "výjezdů")} bez uvedeného věku`);
  if (v.g) vety.push(`Společný projekt s německou školou: ${v.g.slice(0, 2).join(", ")}${v.g.length > 2 ? ` a ${plural(v.g.length - 2, "další", "další", "dalších")}` : ""}`);
  return vety.map((veta) => veta + ".").join(" ");
}
function vyjezdyRadek(s, trida) {
  const text = vyjezdyText(s), stranka = s.v && web(s.v.url);
  if (!text && !stranka) return null;
  return el("p", { class: trida }, `Výjezdy do zahraničí: ${text}${text ? " " : ""}`, stranka ? el("a", { href: stranka }, text ? "Stránka školy o výjezdech" : "stránka školy o výjezdech") : "");
}

/* ------------------------------------------------------------------ matching */
function km(a, b) {
  const r = Math.PI / 180, dla = (b.la - a.la) * r, dlo = (b.lo - a.lo) * r;
  const h = Math.sin(dla / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dlo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/* Pearson correlation of the visitor's six ratings with the programme's profile; null until the ratings differ. */
function shoda(profil) {
  const u = TYPY.map(([t]) => F.typy[t] ?? 1);
  const mu = u.reduce((a, b) => a + b) / 6, mp = profil.reduce((a, b) => a + b) / 6;
  let uv = 0, uu = 0, vv = 0;
  for (let i = 0; i < 6; i++) { uv += (u[i] - mu) * (profil[i] - mp); uu += (u[i] - mu) ** 2; vv += (profil[i] - mp) ** 2; }
  return uu && vv ? uv / Math.sqrt(uu * vv) : null;
}
const hodnoceno = () => new Set(TYPY.map(([t]) => F.typy[t] ?? 1)).size > 1;

function projde(p, obor, sedi) {
  if (!F.nenabizene && !p.o) return false;
  if (!F.znevyhodneni && p.v === 2) return false;
  if (obor.g === "j" ? F.cesty.length < 3 : !F.cesty.includes(obor.g === "p" ? "o" : obor.g)) return false;
  if (F.oblasti.length && !obor.a.some((a) => F.oblasti.includes(a))) return false;
  if (F.temata.length && !(p.t && p.t.some((t) => F.temata.includes(t)))) return false;
  if (sedi !== null && F.jenSedi && sedi < 0.5) return false;
  if (F.forma && p.f !== F.forma) return false;
  if (F.cena !== "vse" && !(p.c !== undefined && p.c <= Number(F.cena))) return false;
  if (F.snadne && p.nk !== 0) return false;
  return true;
}

function filtruj() {
  const slova = plain(F.text).split(/\s+/).filter(Boolean), typy = hodnoceno(), podleSkoly = new Map();
  const shody = new Map(Object.values(OBORY).map((o) => [o.k, typy && o.r ? shoda(o.r) : null]));
  for (const p of PROGRAMY) {
    const s = SKOLY[p.s], obor = OBORY[p.k];
    if (F.kraj !== "" && s.k !== Number(F.kraj)) continue;
    if (F.dm && !s.d && s.dk > 1) continue;
    if (F.vyjezdy && !jezdi(s, F.vyjezdy)) continue;
    if (F.misto && s.km > F.okruh) continue;
    if (!projde(p, obor, shody.get(p.k))) continue;
    if (slova.length) {
      const kde = (p.hledat ??= plain([s.n, s.f, s.o, s.a, obor.n, p.k, p.z].join(" ")));
      if (!slova.every((w) => kde.includes(w))) continue;
    }
    if (!podleSkoly.has(p.s)) podleSkoly.set(p.s, { s, i: p.s, programy: [] });
    podleSkoly.get(p.s).programy.push(p);
  }
  const razeni = F.razeni === "auto" && F.misto && !typy ? "km" : F.razeni;
  vysledek = [...podleSkoly.values()];
  for (const r of vysledek) {
    const sh = (p) => shody.get(p.k) ?? (typy ? 0.5 : 0);
    r.programy.sort((a, b) => sh(b) - sh(a) || collator.compare(OBORY[a.k].n, OBORY[b.k].n) || collator.compare(a.z || "", b.z || ""));
    r.shoda = Math.max(...r.programy.map(sh));
    r.zajem = Math.min(...r.programy.map((p) => p.u ?? 99));
  }
  const obec = (a, b) => collator.compare(a.s.o, b.s.o) || collator.compare(a.s.n, b.s.n);
  const poradi = {
    auto: (a, b) => Math.round((b.shoda - a.shoda) * 10) || (F.misto ? a.s.km - b.s.km : 0) || obec(a, b),
    km: (a, b) => (F.misto ? a.s.km - b.s.km : 0) || obec(a, b),
    zajem: (a, b) => a.zajem - b.zajem || obec(a, b),
    nazev: obec,
  };
  vysledek.sort(poradi[razeni]);
}

/* ------------------------------------------------------------------ rendering: list */
const CESTA = { v: "všeobecná maturita", o: "odborná maturita", u: "výuční list", p: "konzervatoř", j: "střední vzdělání" };
const KONZ = "Přihlášky do prvního kola skončily 30. 11. 2026. Další možnost je druhé kolo 19.–24. 5. 2027, pokud škola vypíše místa.";
const talentova = (p) => p.k.startsWith("82") || p.k.startsWith("79-42");
const delka = (d) => plural(d, "rok", "roky", "let", "roku");

function cenaText(p) {
  const zdrojCeny = p.cb ? ` (${p.cb === "B" ? "podle školy" : p.cu ? "podle katalogu i webu školy" : "podle katalogu"}${p.cr ? ", " + p.cr : ""})` : "";
  if (p.c === 0) return `bez školného${zdrojCeny}${p.cp ? ", škola ale uvádí příspěvky" : ""}`;
  if (p.c === undefined) return "školné nezjištěno";
  return `školné ${p.cl !== undefined ? cz.format(p.cl) + " až " : ""}${cz.format(p.c)} Kč ročně${zdrojCeny}`;
}
function cisla(p) {
  const out = [];
  if (!p.o) return [el("span", {}, `V datech přijímaček ${META.rok} tento obor není.`)];
  if (p.m !== undefined) out.push(el("span", {}, `${META.rok}: ${plural(p.m, "místo", "místa", "míst")}` +
    (p.u !== undefined ? `, ${plural(p.u, "přihláška", "přihlášky", "přihlášek", "přihlášky")} na místo` : "")));
  if (p.mn !== undefined) out.push(el("span", {}, `jednotná zkouška přijatých: nejméně ${cz.format(p.mn)}, průměr ${cz.format(p.pr)} ze 100`));
  if (p.nk === 0 && p.p) out.push(el("span", { class: "stitek" }, "místo měl každý, kdo splnil podmínky"));
  else if (p.nk) out.push(el("span", {}, `odmítnuto pro nedostatek míst: ${cz.format(p.nk)}`));
  if (p.np) out.push(el("span", {}, `odmítnuto pro nesplnění podmínek: ${cz.format(p.np)}`));
  if (p.k2) out.push(el("span", {}, `ve 2. kole ${META.rok} ještě ${plural(p.k2, "volné místo", "volná místa", "volných míst")}`));
  return out;
}
function tlacitkoVyber(p) {
  const k = klic(p), je = vyber.includes(k);
  return el("button", { type: "button", class: "hvezda", "aria-pressed": String(je),
    "aria-label": `${je ? "Odebrat z výběru" : "Přidat do výběru"}: ${OBORY[p.k].n}, ${SKOLY[p.s].n}`,
    onclick: (e) => {
      const i = vyber.indexOf(k);
      if (i < 0) vyber.push(k); else vyber.splice(i, 1);
      ulozVyber(); e.currentTarget.replaceWith(tlacitkoVyber(p)); kresliVyber();
    } }, je ? "Ve výběru" : "Přidat");
}
function radekProgramu(p) {
  const o = OBORY[p.k];
  return el("li", { class: `program linka-${o.g}` },
    el("div", {}, el("b", {}, o.n), p.z ? el("span", { class: "zam" }, p.z) : null,
      el("span", { class: "meta" }, [CESTA[o.g], delka(p.d), p.f !== "d" ? FORMY[p.f][0] + " forma" : "",
        cenaText(p), talentova(p) ? "talentová zkouška" : "", p.j ? p.j.toLowerCase() : "",
        p.v === 2 ? "hlavně pro žáky se znevýhodněním" : ""].filter(Boolean).join(" · "), web(p.cu) ? " · " : "", web(p.cu) ? el("a", { href: p.cu }, "ceník") : ""),
      o.g === "p" ? el("span", { class: "meta" }, KONZ) : null),
    el("div", { class: "cisla" }, ...cisla(p)), tlacitkoVyber(p));
}
function radekSkoly(r) {
  const s = r.s, vse = rozbalene.has(r.i) || r.programy.length <= 5, ukazat = vse ? r.programy : r.programy.slice(0, 4);
  const bydleni = s.d ? `vlastní domov mládeže (${plural(s.d, "lůžko", "lůžka", "lůžek")})`
    : s.dk < 1 ? "domov mládeže do 1 km" : `nejbližší domov mládeže ${cz.format(Math.round(s.dk))} km (${s.dn})`;
  const spojeni = F.misto ? `https://idos.cz/vlakyautobusymhdvse/spojeni/?f=${encodeURIComponent(F.misto.n)}&t=${encodeURIComponent(s.o)}` : null;
  return el("li", { class: "skola-radek", id: `s-${s.i}` },
    el("div", { class: "skola-hlava" }, el("h3", {}, s.n), F.misto ? el("span", { class: "skola-km" }, `${cz.format(Math.round(s.km))} km`) : null),
    el("p", { class: "skola-kde" }, [s.a, { kraj: "krajská", obec: "obecní", stát: "státní", soukromý: "soukromá", církev: "církevní" }[s.z] || s.z,
      bydleni, s.m ? `učí na ${s.m} místech, ověřte které platí pro obor` : ""].filter(Boolean).join(" · ")),
    s.e ? el("p", { class: "skola-kde" }, `Maturita ${META.rok}: ` + s.e.map(([g, podil, n]) => `${g} ${podil} % z ${n} přihlášených`).join(", ")) : null,
    vyjezdyRadek(s, "skola-kde"),
    el("ul", { class: "programy" }, ...ukazat.map(radekProgramu)),
    vse ? null : el("button", { type: "button", class: "odkaz", onclick: () => { rozbalene.add(r.i); $(`s-${s.i}`).replaceWith(radekSkoly(r)); } },
      `Ukázat i ${plural(r.programy.length - 4, "další obor", "další obory", "dalších oborů")}`),
    el("p", { class: "skola-odkazy" },
      web(s.w) ? el("a", { href: s.w }, "Web školy")
        : el("a", { href: `https://duckduckgo.com/?q=${encodeURIComponent(`${s.f || s.n} ${s.o}`)}` }, "Vyhledat web školy"),
      el("a", { href: `https://www.stredniskoly.cz/skola/${s.r}.html` }, "Dny otevřených dveří (katalog)"),
      spojeni ? el("a", { href: spojeni }, "Spojení") : null));
}
function kresliSeznam() {
  const seznam = $("seznam"), kusy = vysledek.slice(0, zobrazeno).map(radekSkoly);
  seznam.replaceChildren(...(kusy.length ? kusy : [el("li", { class: "prazdno" }, `Těmto filtrům neodpovídá žádná škola. Zvětšete okruh, přidejte další cestu${F.temata.length ? ", vypněte téma" : ""}${F.vyjezdy ? ", zrušte filtr výjezdů" : ""} nebo povolte školné.`)]));
  $("dalsi").hidden = vysledek.length <= zobrazeno;
  const programu = vysledek.reduce((n, r) => n + r.programy.length, 0), souhrn = $("souhrn");
  const kde = F.misto ? ` do ${F.okruh} km od obce ${F.misto.n}` : F.kraj !== "" ? `, ${META.kraje[F.kraj]}` : " v celé ČR";
  souhrn.replaceChildren(`${plural(vysledek.length, "škola", "školy", "škol")}${F.vyjezdy ? " " + VYJEZDY[F.vyjezdy][0] : ""}${kde}`,
    el("small", {}, `${plural(programu, "obor nebo zaměření", "obory nebo zaměření", "oborů a zaměření")}, ` +
      `${{ 0: "bez školného", vse: "s jakýmkoli školným" }[F.cena] || `školné do ${cz.format(F.cena)} Kč ročně`}. Čísla jsou z přijímaček ${META.rok} a nejsou hranicí pro rok 2027. `,
      el("a", { href: "#zdroje" }, "Jak je číst")));
}

/* ------------------------------------------------------------------ rendering: map */
const naMapu = (la, lo) => [(lo * MAPA.k - MAPA.x0) * MAPA.s + MAPA.p, (MAPA.y1 - la) * MAPA.s + MAPA.p];
const KM = () => MAPA.s / 111.2;
function kresliMapu() {
  const svg = $("mapa"), pomer = MAPA.w / MAPA.h;
  let [x, y, w, h] = [0, 0, MAPA.w, MAPA.h];
  if (F.misto) {
    const [cx, cy] = naMapu(F.misto.la, F.misto.lo), r = F.okruh * KM() * 1.12;
    [x, y, w, h] = [cx - r * pomer, cy - r, 2 * r * pomer, 2 * r];
  } else if (F.kraj !== "") {
    const [x0, y0, x1, y1] = MAPA.kraje[F.kraj].b, vy = Math.max(y1 - y0, (x1 - x0) / pomer) * 1.08;
    [x, y, w, h] = [(x0 + x1) / 2 - (vy * pomer) / 2, (y0 + y1) / 2 - vy / 2, vy * pomer, vy];
  }
  svg.setAttribute("viewBox", [x, y, w, h].map((v) => v.toFixed(1)).join(" "));
  const r = Math.max(0.35, (5.2 * w) / MAPA.w ** 1 / 1) * (w < 60 ? 1.1 : 1);
  const casti = MAPA.kraje.map((k, i) => el("path", { svg: true, class: "kraj", d: k.d, "data-kraj": i }));
  if (F.misto) {
    const [cx, cy] = naMapu(F.misto.la, F.misto.lo);
    casti.push(el("circle", { svg: true, class: "okruh", cx, cy, r: F.okruh * KM() }));
  }
  for (const v of vysledek) {
    const [cx, cy] = naMapu(v.s.la, v.s.lo);
    casti.push(el("circle", { svg: true, class: "skola", cx: cx.toFixed(2), cy: cy.toFixed(2), r: r.toFixed(2), "stroke-width": (r / 5).toFixed(2), "data-i": v.i }));
  }
  if (F.misto) {
    const [cx, cy] = naMapu(F.misto.la, F.misto.lo), d = r * 1.5;
    casti.push(el("rect", { svg: true, class: "domov", x: cx - d / 2, y: cy - d / 2, width: d, height: d, "stroke-width": r / 4, transform: `rotate(45 ${cx} ${cy})` }));
  }
  svg.replaceChildren(...casti);
  svg.setAttribute("aria-label", `Mapa: ${plural(vysledek.length, "škola odpovídá", "školy odpovídají", "škol odpovídá")} filtrům. Stejné školy jsou v seznamu pod mapou.`);
  $("cela-cr").hidden = !F.misto && F.kraj === "";
}
function pripravMapu() {
  const svg = $("mapa"), tip = $("tip");
  svg.addEventListener("pointermove", (e) => {
    const i = e.target.dataset?.i, kraj = e.target.dataset?.kraj;
    if (i === undefined && kraj === undefined) { tip.hidden = true; return; }
    const v = i !== undefined && vysledek.find((x) => x.i === Number(i));
    tip.textContent = v ? `${v.s.n}: ${plural(v.programy.length, "obor", "obory", "oborů")}` : META.kraje[kraj];
    tip.hidden = false;
    const box = svg.parentElement.getBoundingClientRect();
    tip.style.left = `${Math.min(e.clientX - box.left + 14, box.width - tip.offsetWidth)}px`;
    tip.style.top = `${e.clientY - box.top + 14}px`;
  });
  svg.addEventListener("pointerleave", () => { tip.hidden = true; });
  svg.addEventListener("click", (e) => {
    const { i, kraj } = e.target.dataset || {};
    if (i !== undefined) {
      const pozice = vysledek.findIndex((x) => x.i === Number(i));
      if (pozice >= zobrazeno) { zobrazeno = pozice + 1; kresliSeznam(); }
      $(`s-${SKOLY[i].i}`).scrollIntoView({ block: "start" });
    } else if (kraj !== undefined && F.kraj !== kraj && !F.misto) { F.kraj = kraj; $("kraj").value = kraj; obnov(); }
  });
  $("cela-cr").addEventListener("click", () => { F.kraj = ""; $("kraj").value = ""; nastavMisto(null); obnov(); });
}

function obnov() {
  zobrazeno = STRANKA;
  rozbalene = new Set();
  filtruj(); kresliSeznam(); kresliMapu(); kresliTypy();
}

/* ------------------------------------------------------------------ filters */
function nastavMisto(obec) {
  F.misto = obec;
  $("misto").value = obec ? obec.n : "";
  if (obec) { F.kraj = ""; $("kraj").value = ""; for (const s of SKOLY) s.km = km(obec, s); }
}
function kresliTypy() {
  const out = $("typy-vysledek");
  if (!hodnoceno()) { out.textContent = "Ohodnoťte aspoň dva typy různě a školy se seřadí podle toho, jak k vám jejich obory sedí."; return; }
  const nej = Object.values(OBORY).filter((o) => o.r && PROGRAMY_OBORU.has(o.k)).map((o) => [shoda(o.r), o.n]).sort((a, b) => b[0] - a[0]);
  out.textContent = `Nejblíž vychází: ${[...new Set(nej.slice(0, 12).map((x) => x[1]))].slice(0, 7).join(", ")}. Gymnázia a lycea profil nemají, řadíme je doprostřed.`;
}
let PROGRAMY_OBORU;
function promitniFiltry() { /* state -> controls, after a reload or a reset */
  document.querySelectorAll("#oblasti .cip").forEach((c) => c.setAttribute("aria-pressed", String(F.oblasti.includes(c.value))));
  document.querySelectorAll("#temata .cip").forEach((c) => c.setAttribute("aria-pressed", String(F.temata.includes(c.value))));
  for (const [t] of TYPY) { const r = $(`typ-${t}-${F.typy[t] ?? 1}`); if (r) r.checked = true; }
  for (const c of ["v", "o", "u"]) $(`cesta-${c}`).checked = F.cesty.includes(c);
  $("jen-sedi").checked = F.jenSedi; $("okruh").value = F.okruh; $("kraj").value = F.kraj; $("dm").checked = F.dm;
  $("cena").value = F.cena; $("forma").value = F.forma; $("vyjezdy").value = F.vyjezdy; $("snadne").checked = F.snadne;
  $("znevyhodneni").checked = F.znevyhodneni; $("nenabizene").checked = F.nenabizene; $("text").value = F.text;
  $("razeni").value = F.razeni; nastavMisto(F.misto);
}
function pripravFiltry() {
  $("filtry").addEventListener("submit", (e) => e.preventDefault());
  $("filtry-prepinac").addEventListener("click", (e) => {
    const otevreno = $("filtry").classList.toggle("otevrene");
    e.currentTarget.setAttribute("aria-expanded", String(otevreno));
    e.currentTarget.textContent = otevreno ? "Skrýt filtry" : "Upravit, co hledáte";
  });
  $("oblasti").append(...META.oblasti.map((o) => el("button", { type: "button", class: "cip", value: o.i, title: o.p, "aria-pressed": "false",
    onclick: (e) => {
      F.oblasti = F.oblasti.includes(o.i) ? F.oblasti.filter((x) => x !== o.i) : [...F.oblasti, o.i];
      e.currentTarget.setAttribute("aria-pressed", String(F.oblasti.includes(o.i))); obnov();
    } }, o.n)));
  /* A topic is a keyword in the focus name the school reported; the count is for the whole country, before other filters. */
  $("temata").append(...META.temata.map((t) => el("button", { type: "button", class: "cip", value: t.i, "aria-pressed": "false",
    title: `${t.p}. V roce ${META.rok} v celé ČR: ${plural(t.c, "nabídka", "nabídky", "nabídek")}.`,
    onclick: (e) => {
      F.temata = F.temata.includes(t.i) ? F.temata.filter((x) => x !== t.i) : [...F.temata, t.i];
      e.currentTarget.setAttribute("aria-pressed", String(F.temata.includes(t.i))); obnov();
    } }, t.n)));
  $("typy").append(...TYPY.map(([t, nazev, popis]) => el("fieldset", { class: "typ" }, el("legend", {}, nazev), el("p", {}, popis),
    el("div", { class: "mira" }, ...["nebaví", "napůl", "baví"].map((text, v) => el("label", {},
      el("input", { type: "radio", name: `typ-${t}`, id: `typ-${t}-${v}`, value: v, checked: v === 1, onchange: () => { F.typy[t] = v; obnov(); } }),
      el("span", {}, text)))))));
  for (const [i, k] of META.kraje.entries()) { $("kraj").append(el("option", { value: i }, k)); $("dm-kraj").append(el("option", { value: i }, k)); }
  const bool = { "jen-sedi": "jenSedi", dm: "dm", snadne: "snadne", znevyhodneni: "znevyhodneni", nenabizene: "nenabizene" };
  for (const [id, k] of Object.entries(bool)) $(id).addEventListener("change", (e) => { F[k] = e.target.checked; obnov(); });
  for (const c of ["v", "o", "u"]) $(`cesta-${c}`).addEventListener("change", () => { F.cesty = ["v", "o", "u"].filter((x) => $(`cesta-${x}`).checked); obnov(); });
  for (const id of ["cena", "forma", "vyjezdy", "razeni"]) $(id).addEventListener("change", (e) => { F[id] = e.target.value; obnov(); });
  $("okruh").addEventListener("change", (e) => { F.okruh = Number(e.target.value); obnov(); });
  $("kraj").addEventListener("change", (e) => { const k = e.target.value; nastavMisto(null); F.kraj = k; $("kraj").value = k; obnov(); });
  let cekani;
  $("text").addEventListener("input", (e) => { clearTimeout(cekani); cekani = setTimeout(() => { F.text = e.target.value; obnov(); }, 180); });
  $("zrusit").addEventListener("click", () => { F = vychozi(); promitniFiltry(); obnov(); });
  $("dalsi").addEventListener("click", () => { zobrazeno += STRANKA; kresliSeznam(); });
  pripravMisto();
}
function pripravMisto() {
  const vstup = $("misto"), seznam = $("misto-seznam");
  let nabidka = [], oznaceno = -1;
  const zavri = () => { seznam.hidden = true; vstup.setAttribute("aria-expanded", "false"); vstup.removeAttribute("aria-activedescendant"); };
  const zvol = (o) => { nastavMisto({ n: o[0], la: o[2], lo: o[3] }); zavri(); obnov(); };
  const nacti = async () => (OBCE ??= (await (await fetch("data/obce.json")).json()).map((o) => [...o, plain(o[0])]));
  const oznac = (i) => {
    oznaceno = i;
    [...seznam.children].forEach((li, j) => li.setAttribute("aria-selected", String(i === j)));
    if (i >= 0) { vstup.setAttribute("aria-activedescendant", `misto-${i}`); seznam.children[i].scrollIntoView({ block: "nearest" }); }
  };
  vstup.addEventListener("focus", nacti, { once: true });
  vstup.addEventListener("input", async () => {
    const q = plain(vstup.value.trim());
    if (!q) { zavri(); if (F.misto) { nastavMisto(null); obnov(); } return; }
    await nacti();
    const skolVObci = (o) => -SKOLY.reduce((n, s) => n + (s.o === o[0]), 0);
    nabidka = OBCE.filter((o) => o[4].startsWith(q)).sort((a, b) => a[4].length - b[4].length || skolVObci(a) - skolVObci(b)).slice(0, 8);
    seznam.replaceChildren(...nabidka.map((o, i) => el("li", { role: "option", id: `misto-${i}`, "aria-selected": "false",
      onpointerdown: (e) => { e.preventDefault(); zvol(o); } }, o[0] + " ", el("small", {}, o[1] ? `okres ${o[1]}` : ""))));
    seznam.hidden = !nabidka.length; vstup.setAttribute("aria-expanded", String(!!nabidka.length)); oznaceno = -1;
  });
  vstup.addEventListener("keydown", (e) => {
    if (seznam.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); oznac((oznaceno + (e.key === "ArrowDown" ? 1 : -1) + nabidka.length) % nabidka.length); }
    else if (e.key === "Enter") { e.preventDefault(); zvol(nabidka[Math.max(oznaceno, 0)]); }
    else if (e.key === "Escape") zavri();
  });
  vstup.addEventListener("blur", () => { zavri(); if (!F.misto) vstup.value = ""; else vstup.value = F.misto.n; });
}

/* ------------------------------------------------------------------ other views */
const datum = (s) => new Date(`${s}T00:00:00`);
const den = (d, rok) => `${d.getDate()}. ${d.getMonth() + 1}.${rok ? " " + d.getFullYear() : ""}`;
const rozsah = (a, b) => a === b ? den(datum(a), true) : datum(a).getMonth() === datum(b).getMonth()
  ? `${datum(a).getDate()}.–${den(datum(b), true)}` : `${den(datum(a))} – ${den(datum(b), true)}`;
/* keep "1 500 Kč", "22. 2. 2027" and "§ 18" on one line */
const nb = (s) => s && s.replace(/(\d\.) (?=\d)|(\d) (?=\d{3}(?!\d))|(\d) (?=Kč|DKK|USD|GBP|%)|(§) (?=\d)/g, (m) => m.trimEnd() + "\u00a0");
const DRUH_ZDROJE = { A: "úřední zdroj", B: "web školy nebo pořadatele", C: "druhotný zdroj" };
const zdroj = (r) => el("p", { class: "zdroj" }, el("a", { href: r.url }, new URL(r.url).hostname.replace(/^www\./, "")), `, ${DRUH_ZDROJE[r.odznak]}, ověřeno ${den(datum(r.overeno), true)}`);

function kresliTerminy() {
  const dnes = new Date(); dnes.setHours(0, 0, 0, 0);
  const za = (d) => Math.round((d - dnes) / 864e5);
  const terminy = [...META.terminy].sort((a, b) => a.datum_od.localeCompare(b.datum_od) || a.datum_do.localeCompare(b.datum_do));
  const prvni = terminy.find((t) => datum(t.datum_do) >= dnes);
  $("osa").replaceChildren(...terminy.map((t) => {
    const od = za(datum(t.datum_od)), doo = za(datum(t.datum_do));
    const kdy = doo < 0 ? "už proběhlo" : od <= 0 ? (doo ? `probíhá, zbývá ${plural(doo, "den", "dny", "dní")}` : "dnes") : `${od === doo ? "" : "začíná "}za ${plural(od, "den", "dny", "dní")}`;
    return el("li", { class: doo < 0 ? "minulo" : t === prvni ? "dalsi-termin" : "" }, el("time", { datetime: t.datum_od }, rozsah(t.datum_od, t.datum_do)),
      el("div", {}, el("b", {}, t.udalost), el("p", {}, nb(t.popis) || ""), el("p", { class: "kdy" }, kdy), zdroj(t)));
  }));
  const prihlasky = META.terminy.find((t) => t.id === "prihlasky");
  const od = za(datum(prihlasky.datum_od)), doo = za(datum(prihlasky.datum_do));
  $("nejblizsi").replaceChildren(el("b", {}, `Přihlášky ${rozsah(prihlasky.datum_od, prihlasky.datum_do)}`),
    od > 0 ? `, začínají za ${plural(od, "den", "dny", "dní")}` : doo >= 0 ? `, zbývá ${plural(doo, "den", "dny", "dní")}` : ", už skončily");
}
function kresliFormy() {
  $("formy-telo").append(...Object.entries(FORMY).map(([f, [nazev, popis]]) => el("tr", {}, el("th", { scope: "row" }, nazev), el("td", {}, popis),
    el("td", {}, el("button", { type: "button", class: "odkaz", onclick: () => { F = { ...vychozi(), forma: f, cena: "vse", znevyhodneni: true }; promitniFiltry(); obnov(); location.hash = "hledat"; } },
      `${plural(META.pocty.forem[f] || 0, "nabídka", "nabídky", "nabídek")} po 9. třídě`)))));
  $("zkracene-pocet").textContent = `${plural(META.pocty.zkracenych_skol, "škola", "školy", "škol")} v ${META.pocty.zkracenych} nabídkách`;
}
/* Four kinds of going abroad with the school; each button opens the schools the matching filter finds. */
function kresliVyjezdy() {
  const v = META.vyjezdy, nabizi = new Set(PROGRAMY.filter((p) => p.o).map((p) => p.s));
  const radky = [
    ["erasmus", "Výjezd skupiny s učitelem", "2 až 30 dní", "Část třídy nebo víc žáků najednou na partnerskou školu v jiné zemi.", plural(v.skupina, "žák", "žáci", "žáků")],
    ["mesic", "Pobyt jednotlivce na cizí škole", "10 dní až rok", "Žák chodí do tamní školy a bydlí v rodině nebo na internátu.", `${plural(v.kratky, "žák", "žáci", "žáků")} do měsíce, ${cz.format(v.dlouhy)} na měsíc a déle`],
    ["staz", "Odborná stáž", "10 dní až rok", "Praxe ve firmě nebo škole pro žáky odborných škol a učilišť.", `${plural(v.staz + v.dlouha_staz, "žák", "žáci", "žáků")}, z toho ${cz.format(v.dlouha_staz)} na tři měsíce a déle`],
    ["nemecko", "Výměna s německou školou", "podle domluvy škol", "Společný projekt dvou škol s příspěvkem Česko-německého fondu budoucnosti.", "počet žáků fond neuvádí"],
  ];
  $("vyjezdy-rok").textContent = v.rok;
  $("vyjezdy-telo").append(...radky.map(([druh, nazev, doba, popis, zaku]) => {
    const skol = SKOLY.filter((s, i) => nabizi.has(i) && jezdi(s, druh)).length;
    return el("tr", {}, el("th", { scope: "row" }, nazev), el("td", {}, doba), el("td", {}, popis), el("td", { "data-popis": `V roce ${v.rok}` }, nb(zaku)),
      el("td", {}, el("button", { type: "button", class: "odkaz", onclick: () => { F = { ...vychozi(), vyjezdy: druh, cena: "vse", znevyhodneni: true }; promitniFiltry(); obnov(); location.hash = "hledat"; } },
        `${plural(skol, "škola", "školy", "škol")} ${VYJEZDY[druh][0]}`)));
  }));
}
const polozky = (dvojice) => el("dl", {}, ...dvojice.filter(([, v]) => v).flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, nb(v))]));
/* A hand-kept route; when it names one registered programme, last year's admission numbers and the Přidat button come with it. */
function zaznamCesty(c) {
  const p = c.kkov && PROGRAMY.filter((x) => SKOLY[x.s].r === c.redizo && x.k === c.kkov && x.f === c.forma_kod);
  return el("article", { class: "zaznam" }, el("h3", {}, c.nazev), el("p", { class: "kdo" }, [c.obec, c.obor, c.forma].filter(Boolean).join(" · ")),
    polozky([["Jak to chodí", c.jak_funguje], ["Pro koho", c.podminky], ["Cena", c.cena], ["Bydlení", c.ubytovani], ["Přijímání", c.prijimani]]),
    p && p.length === 1 ? el("div", { class: "loni" }, el("div", { class: "cisla" }, ...cisla(p[0])), tlacitkoVyber(p[0])) : null, zdroj(c));
}
function kresliVrstvy() {
  $("cesty-seznam").replaceChildren(...SKUPINY_CEST.map(([typ, nadpis, popis]) => [META.cesty.filter((c) => c.typ === typ), nadpis, popis]).filter(([c]) => c.length)
    .map(([c, nadpis, popis]) => el("section", { class: "skupina" }, el("h2", {}, nadpis), el("p", {}, popis), el("div", { class: "zaznamy" }, ...c.map(zaznamCesty)))));
  for (const typ of ["stat", "stipendium"]) $(`${typ}-seznam`).replaceChildren(el("div", { class: "zaznamy" }, ...META.cesty.filter((c) => c.typ === typ).map(zaznamCesty)));
  const stavy = { otevreno: "lze se ještě hlásit na 2027/28", overit: "přihlášky běží, ověřte, zda berou po 9. třídě", uzavreno: "na 2027/28 už uzavřeno", prubezne: "podle školy a programu", pozdeji: "až ze střední školy", volna: "jen na uvolněná místa" };
  for (const skupina of ["skola", "sam", "misto"]) $(`zahranici-${skupina}`).replaceChildren(...META.zahranici.filter((z) => z.skupina === skupina).map((z) => el("article", { class: "zaznam" }, el("h3", {}, z.program),
    el("p", { class: "kdo" }, [z.zeme, z.delka, z.kvalifikace].filter(Boolean).join(" · ")), el("p", { class: `stav ${z.stav}` }, stavy[z.stav] || z.stav),
    polozky([["Jazyk", z.jazyk], ["Pro koho", z.kdo], ["Hradí se", z.hradi], ["Platí rodina", z.rodina], ["Kdy", z.kdy]]), zdroj(z))));
}
function kresliDomovy() {
  const kraj = Number($("dm-kraj").value), d = DOMOVY.filter((x) => x.k === kraj);
  $("dm-souhrn").textContent = `${plural(d.length, "domov", "domovy", "domovů")}, ${plural(d.reduce((n, x) => n + x.l, 0), "lůžko", "lůžka", "lůžek")}`;
  $("dm-telo").replaceChildren(...d.map((x) => el("tr", {}, el("td", {}, x.n, el("br"), el("span", { class: "drobne" }, x.a)), el("td", {}, x.o), el("td", {}, x.z), el("td", { class: "cislo" }, cz.format(x.l)))));
}
function kresliVyber() {
  const podle = new Map(PROGRAMY.map((p) => [klic(p), p])), seznam = $("vyber-seznam");
  const radky = vyber.map((k) => [k, podle.get(k)]).filter(([, p]) => p);
  const konz = radky.filter(([, p]) => OBORY[p.k].g === "p").length, talent = radky.filter(([, p]) => talentova(p)).length - konz;
  const bez = radky.length - talent - konz;
  $("vyber-stav").textContent = !radky.length ? "Zatím nic. U oborů v záložce Najít školu klikněte na Přidat."
    : `Bez talentové zkoušky ${bez} ze 3 možných, s talentovou ${talent} ze 2.` + (bez > 3 || talent > 2 ? " Do přihlášky se jich tolik nevejde, ty spodní budete muset vyřadit." : "") +
      (konz ? ` Konzervatoře (${konz}) do únorové přihlášky nepatří, jejich první kolo skončilo 30. 11. 2026.` : "");
  const posun = (k, o) => { const i = vyber.indexOf(k), [x] = vyber.splice(i, 1); vyber.splice(i + o, 0, x); ulozVyber(); kresliVyber(); };
  seznam.replaceChildren(...radky.map(([k, p], i) => {
    const s = SKOLY[p.s], o = OBORY[p.k];
    return el("li", {}, el("div", {}, el("b", {}, o.n), p.z ? `, ${p.z}` : "", el("p", {}, `${s.n}, ${s.a}`),
      el("p", { class: "drobne" }, [CESTA[o.g], delka(p.d), FORMY[p.f][0], cenaText(p), s.d ? "vlastní domov mládeže" : ""].filter(Boolean).join(" · ")),
      vyjezdyRadek(s, "drobne"),
      el("div", { class: "cisla" }, ...cisla(p)), web(s.w) ? el("a", { href: s.w }, "Web školy") : ""),
      el("div", { class: "ovl" },
        el("button", { type: "button", "aria-label": `Posunout výš: ${o.n}, ${s.n}`, disabled: i === 0, onclick: () => posun(k, -1) }, "↑"),
        el("button", { type: "button", "aria-label": `Posunout níž: ${o.n}, ${s.n}`, disabled: i === radky.length - 1, onclick: () => posun(k, 1) }, "↓"),
        el("button", { type: "button", "aria-label": `Odebrat: ${o.n}, ${s.n}`, onclick: () => { vyber = vyber.filter((x) => x !== k); ulozVyber(); kresliVyber(); kresliSeznam(); } }, "×")));
  }));
  $("kopirovat").hidden = !radky.length;
  $("kopirovat").onclick = async () => {
    const text = radky.map(([, p], i) => { const s = SKOLY[p.s];
      return `${i + 1}. ${OBORY[p.k].n}${p.z ? ", " + p.z : ""} (${p.k}, ${delka(p.d)}, ${FORMY[p.f][0]})\n   ${s.n}, ${s.a}, ${cenaText(p)}${s.w ? "\n   " + s.w : ""}`; }).join("\n");
    try { await navigator.clipboard.writeText(text); $("kopirovat-stav").textContent = "Zkopírováno."; }
    catch { $("kopirovat-stav").textContent = "Prohlížeč kopírování nepovolil."; }
  };
}

/* ------------------------------------------------------------------ views and start */
function ukazPohled() {
  const chteny = location.hash.slice(1), pohledy = [...document.querySelectorAll("[data-pohled]")];
  const jmeno = pohledy.some((p) => p.dataset.pohled === chteny) ? chteny : "hledat";
  if (chteny === "obsah") return;
  const zmena = pohledy.find((p) => !p.hidden)?.dataset.pohled !== jmeno;
  pohledy.forEach((p) => { p.hidden = p.dataset.pohled !== jmeno; });
  document.querySelectorAll(".navigace a").forEach((a) => a.hash === `#${jmeno}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (zmena) window.scrollTo({ top: 0, behavior: "instant" });
}
async function start(predtim = {}) {
  const nacti = async (n) => { const r = await fetch(`data/${n}.json`); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json(); };
  let obory;
  [SKOLY, PROGRAMY, obory, DOMOVY, META, MAPA] = await Promise.all(["skoly", "programy", "obory", "domovy", "meta", "mapa"].map(nacti));
  OBORY = Object.fromEntries(obory.map((o) => [o.k, o]));
  PROGRAMY_OBORU = new Set(PROGRAMY.filter((p) => p.o && !p.v).map((p) => p.k));
  if (predtim.F) F = { ...vychozi(), ...predtim.F };
  document.querySelectorAll("[data-rok]").forEach((n) => { n.textContent = META.rok; });
  document.querySelectorAll("[data-stav]").forEach((n) => { n.textContent = den(datum(META.stav), true); });
  nactiVyber(); ulozVyber();
  pripravFiltry(); pripravMapu(); promitniFiltry(); obnov();
  kresliTerminy(); kresliFormy(); kresliVyjezdy(); kresliVrstvy(); kresliVyber();
  $("dm-kraj").addEventListener("change", kresliDomovy); kresliDomovy();
  addEventListener("hashchange", ukazPohled); ukazPohled();
  addEventListener("claude:export", (e) => e.detail.setRows("#seznam", vysledek.flatMap((r) => r.programy.map((p) => ({
    Škola: r.s.n, Adresa: r.s.a, Obor: OBORY[p.k].n, Kód: p.k, Zaměření: p.z || "", Délka: delka(p.d), Forma: FORMY[p.f][0], Školné: cenaText(p),
    [`Přihlášek na místo ${META.rok}`]: p.u ?? "", "Nejnižší skóre přijatých": p.mn ?? "", "Domov mládeže": r.s.d ? `${r.s.d} lůžek` : "", "Výjezdy do zahraničí": vyjezdyText(r.s) || (r.s.v ? r.s.v.url : ""), Web: r.s.w || "",
  })))));
  window.claude?.hot?.snapshot?.(() => ({ F }));
}
const chyba = (e) => { console.error(e); $("souhrn").textContent = "Data se nepodařilo načíst. Zkuste stránku obnovit."; };
const hot = window.claude?.hot;
if (hot?.ready) hot.ready((d) => start(d || {}).catch(chyba)); else start(hot?.data || {}).catch(chyba);
