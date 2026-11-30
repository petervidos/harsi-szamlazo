import { DATA } from "./data.js";
import { compute, ft, num, STATUS } from "./calc.js";

{
const app = document.getElementById("app");
const lb = document.getElementById("lb");
const toastEl = document.getElementById("toast");
const N = DATA.people.length;
const rate = DATA.serviceRate;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
const personById = Object.fromEntries(DATA.people.map((p) => [p.id, p]));
const itemById = Object.fromEntries(DATA.items.map((i) => [i.id, i]));
const PAYEE = personById[DATA.payee.id].name;
const GIFTER = personById[DATA.gift.paidBy].name;
const B = DATA.birthday;

let state = null, calc = null, loadError = null, busy = false;
const drafts = {};
let harsiDraft = null;
let adminKey = ls.get("harsi-admin-key");

// ---------- adatok ----------
async function api(path, body) {
  const res = await fetch(path, body
    ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
    : { cache: "no-store" });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data?.error || "Nem érem el a szervert. Próbáld újra.");
  return data;
}
function setState(s) {
  state = s;
  calc = compute(state);
  for (const p of DATA.people) {
    const srv = state.people[p.id]?.items || {};
    if (!drafts[p.id]?.dirty) drafts[p.id] = { items: { ...srv }, dirty: false };
  }
  if (!harsiDraft?.dirty) harsiDraft = { items: { ...(state.admin.harsi || {}) }, dirty: false };
}
async function refresh() {
  try { setState((await api("/api/state")).state); loadError = null; }
  catch (e) { loadError = e.message; }
  render();
}
async function act(path, body, okMsg) {
  if (busy) return;
  busy = true; render();
  try {
    const r = await api(path, body);
    if (r.state) setState(r.state);
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) {
    toast(e.message, true);
    refresh();
    return false;
  } finally { busy = false; render(); }
}
function toast(msg, err) {
  toastEl.textContent = msg;
  toastEl.className = "toast show" + (err ? " err" : "");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (toastEl.className = "toast"), err ? 6000 : 3200);
}

// ---------- útvonalak ----------
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("admin-")) {
    adminKey = h.slice(6);
    ls.set("harsi-admin-key", adminKey);
    history.replaceState(null, "", "#admin");
    return { view: "admin" };
  }
  if (h === "admin") return { view: "admin" };
  if (h === "osszesito") return { view: "overview" };
  if (h.startsWith("p-") && personById[h.slice(2)]) return { view: "person", id: h.slice(2) };
  return { view: "home" };
}

// ---------- apró elemek ----------
const ICON = {
  glass: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l-1.5 17a1 1 0 0 1-1 .9h-7a1 1 0 0 1-1-.9z"/><path d="M6.6 9h10.8"/></svg>',
  cup: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/></svg>',
  beer: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h10v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2"/><path d="M5 7a2.5 2.5 0 0 1 2.5-3 3 3 0 0 1 5 0A2.5 2.5 0 0 1 15 7"/></svg>',
  scoop: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11a5 5 0 0 1 10 0"/><path d="M6 11h12l-6 10z"/></svg>',
};
const iconFor = (it) => it.kind === "coffee" || it.kind === "hot" ? ICON.cup : it.kind === "beer" ? ICON.beer : it.cat === "desszert" ? ICON.scoop : ICON.glass;
const candle = '<svg class="candle" width="22" height="30" viewBox="0 0 22 30" aria-hidden="true"><path d="M11 1c3.5 4.5 3.5 8 0 10.5C7.5 9 7.5 5.5 11 1z" fill="#ff8aa3"/><path d="M11 5.5c1.4 2 1.4 3.6 0 4.8-1.4-1.2-1.4-2.8 0-4.8z" fill="#ffd1a8"/><rect x="8" y="12.5" width="6" height="17" rx="1.5" fill="#fbeef2"/><path d="M8 17l6-2.5M8 22l6-2.5M8 27l6-2.5" stroke="#c42e50" stroke-width="1.6"/></svg>';

function statusLabel(pc) {
  if (pc.due < 0 && pc.status === "paid") return "Elfogadta";
  if (pc.due < 0 && pc.status === "received") return `${PAYEE} kifizette`;
  return STATUS[pc.status];
}
const pill = (pc) => `<span class="pill ${pc.status}">${esc(statusLabel(pc))}</span>`;
const header = (home) => home
  ? `<header class="band home-band"><div class="wrap">
      <div class="brand">${candle}${esc(DATA.venue)} · ${esc(DATA.date)}</div>
      <h1>${esc(DATA.title)}</h1>
      <p class="sub">A blokk: <b>${ft(DATA.receiptTotal)}</b> (${ft(DATA.receiptNet)} + 13% szervízdíj) · ajándék: <b>${ft(DATA.gift.amount)}</b> · ${N} fő</p>
    </div></header>`
  : `<header class="band"><div class="wrap"><a class="brand" href="#">${candle}${esc(DATA.title)}</a></div></header>`;

function liveFor(pid) {
  const people = { ...state.people, [pid]: { ...(state.people[pid] || {}), items: drafts[pid].items } };
  return compute({ ...state, people }).people.find((p) => p.id === pid);
}

// ---------- nézetek ----------
function viewHome() {
  const last = ls.get("harsi-last");
  const pct = Math.min(100, (calc.assignedNet / DATA.receiptNet) * 100);
  return `${header(true)}<main class="wrap">
    <h2 style="margin-top:6px">Ki vagy?</h2>
    <ul class="names">${calc.people.map((pc) => `<li><a class="name${pc.id === last ? " last" : ""}" href="#p-${pc.id}">
      <strong>${esc(pc.name)}</strong>${pill(pc)}</a></li>`).join("")}</ul>
    <h2>Hogyan számolunk?</h2>
    <ol class="how">
      <li>Bejelölöd, mit ettél és ittál. Az étterem <b>minden tételre 13% szervízdíjat</b> számolt fel – ezt hozzáadjuk, és külön is látod.</li>
      <li>${esc(B)} fogyasztását, az asztalra kért ásványvizet és a torta felszolgálását <b>${N} felé osztjuk</b>, szervízdíjjal.</li>
      <li>A tortát és a virágot (${ft(DATA.gift.amount)}) ${esc(GIFTER)} vette – ez is ${N} felé oszlik, szervízdíj nélkül.</li>
      <li>Amint ${esc(PAYEE)} beírja ${esc(B)} fogyasztását, megjelenik a végösszeged. Elutalod Vidinek, aztán itt jelzed.</li>
    </ol>
    <h2>Hol tartunk?</h2>
    <div class="card">
      <div>A blokkból kiosztva: <b class="nowrap">${ft(calc.assignedNet)}</b> / <span class="nowrap">${ft(DATA.receiptNet)}</span></div>
      <div class="progress" aria-hidden="true"><i style="width:${pct.toFixed(1)}%"></i></div>
      <a class="back" href="#osszesito">Ki mit vitt? – összesítő →</a>
    </div>
  </main>${footer()}`;
}

function itemRow(it, pid, locked) {
  const ic = calc.items.find((x) => x.id === it.id);
  const mine = drafts[pid].items[it.id] || 0;
  const others = ic.claims.filter((c) => c.pid !== pid);
  const othersQ = others.reduce((s, c) => s + c.q, 0);
  const max = it.qty - othersQ - ic.harsi;
  const who = [...others.map((c) => `<b>${esc(c.name)}</b>${c.q > 1 ? " ×" + c.q : ""}`),
    ...(ic.harsi ? [`<b>${esc(B)}</b>${ic.harsi > 1 ? " ×" + ic.harsi : ""}`] : [])];
  const free = Math.max(0, max - mine);
  let whoTxt = "";
  if (who.length) whoTxt = (max <= 0 && !mine ? "Elfogyott – " : "Bejelölte: ") + who.join(", ");
  if (it.qty > 1 && free > 0) whoTxt += (whoTxt ? " · " : "") + `még ${free} adag szabad`;
  const thumb = it.photo
    ? `<button class="thumb" type="button" data-act="photo" data-id="${it.id}" aria-label="${esc(it.name)} – fotó"><img src="${esc(it.photo)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('ph');this.remove()"></button>`
    : `<span class="thumb ph" aria-hidden="true">${iconFor(it)}</span>`;
  return `<li class="item${mine ? " mine" : ""}${max <= 0 && !mine ? " gone" : ""}">
    ${thumb}
    <div class="info">
      <div class="nm">${esc(it.name)}</div>
      ${it.desc ? `<div class="ds">${esc(it.desc)}</div>` : ""}
      <div class="pr"><span class="nowrap">${ft(it.price)}</span> <span class="fee nowrap">+ ${ft(it.price * rate)} szervízdíj</span>${it.qty > 1 ? ` <span class="fee nowrap">· ${it.qty} adag a blokkon</span>` : ""}</div>
      ${whoTxt ? `<div class="who">${whoTxt}</div>` : ""}
    </div>
    <div class="stepper" role="group" aria-label="${esc(it.name)} – adag">
      <button type="button" id="dec-${it.id}" data-act="dec" data-id="${it.id}" aria-label="Kevesebb" ${locked || busy || mine <= 0 ? "disabled" : ""}>−</button>
      <output aria-live="polite">${mine}</output>
      <button type="button" class="plus" id="inc-${it.id}" data-act="inc" data-id="${it.id}" aria-label="Több" ${locked || busy || mine >= max ? "disabled" : ""}>+</button>
    </div>
  </li>`;
}

function receiptCard(pc, saved) {
  const rows = pc.rows.map((r) => {
    const sub = r.key === "own"
      ? `${pc.ownCount} adag`
      : r.key === "harsi" && r.pending ? `${r.note} · még nincs megadva` : r.note;
    if (r.key === "harsi" && r.pending)
      return `<tr class="pending"><td>${esc(r.label)}<small>${esc(sub)}</small></td><td colspan="3">függőben</td></tr>`;
    return `<tr><td>${esc(r.label)}<small>${esc(sub)}</small></td><td>${num(r.net)}</td><td>${num(r.fee)}</td><td>${num(r.total)}</td></tr>`;
  }).join("");
  const pending = !calc.final;
  let due;
  if (pc.isPayee) due = `<span>A te részed – neked nincs utalnivalód</span><strong>${ft(pc.total)}</strong>`;
  else if (pc.due < 0) due = `<span>${esc(PAYEE)} utal neked</span><strong>${ft(-pc.due)}</strong>`;
  else due = `<span>${pending ? "Eddig" : `Utalandó Vidinek`}</span><strong>${ft(pc.due)}</strong>`;
  if (pending) due += `<small>+ ${esc(B)} fogyasztásából rád eső rész, amint ${esc(PAYEE)} megadja. Addig ez nem végleges.</small>`;
  else due += `<small>Egész forintra kerekítve.</small>`;
  const lines = pc.ownLines.length
    ? `<details class="lines"><summary>Saját tételeid (${pc.ownCount})</summary><ul>${pc.ownLines.map((l) =>
        `<li><span>${esc(l.name)}${l.q > 1 ? " ×" + l.q : ""}</span><span>${ft(l.net)}</span></li>`).join("")}</ul></details>` : "";
  const harsiLines = calc.final && calc.harsiLines.length
    ? `<details class="lines"><summary>Mit fogyasztott ${esc(B)}?</summary><ul>${calc.harsiLines.map((l) =>
        `<li><span>${esc(l.name)}${l.q > 1 ? " ×" + l.q : ""}</span><span>${ft(l.net)}</span></li>`).join("")}</ul></details>` : "";
  return `<div class="receipt" id="receipt">
    <div class="rc-head"><b>${esc(pc.name)} összesítője</b>${saved ? "" : "még nincs elmentve"}</div>
    <table class="rc">
      <thead><tr><th>Ft</th><th>Ár</th><th>Szervízdíj</th><th>Összesen</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td>Összesen</td><td>${num(pc.net)}</td><td>${num(pc.fee)}</td><td>${num(pc.total)}</td></tr></tfoot>
    </table>
    ${pc.credit ? `<div class="rc-credit"><span>Te vetted: ${esc(DATA.gift.label)}</span><span>−${ft(pc.credit)}</span></div>` : ""}
    <div class="rc-due">${due}</div>
    ${lines}${harsiLines}
  </div>`;
}

function copyBtn(value, label = "Másol") {
  return `<button type="button" class="copy" data-copy="${esc(value)}">${esc(label)}</button>`;
}

function payBlock(pc, dirty) {
  const rec = pc.rec;
  if (pc.isPayee) {
    return `<div class="note ok">Te fizetted a teljes számlát (${ft(DATA.receiptTotal)}), így neked nincs utalnivalód. A fenti összeg a saját részed: ennyi marad nálad a végén.</div>
      ${adminKey ? `<a class="btn ghost" href="#admin">Vidi pultja →</a>` : ""}`;
  }
  if (!rec.submittedAt) return `<div class="note info">Jelöld be, mit fogyasztottál, és mentsd el az alsó sávban. Utána itt jelennek meg az utalás adatai.</div>`;
  if (dirty) return `<div class="note warn">Módosítottál a tételeken – mentsd el az alsó sávban.</div>`;
  if (rec.receivedAt) {
    return pc.due < 0
      ? `<div class="note ok"><b>Rendezve.</b> ${esc(PAYEE)} kifizette neked: ${ft(-pc.due)}.</div>`
      : `<div class="note ok"><b>Rendezve, köszi!</b> ${esc(PAYEE)} visszaigazolta az utalásodat (${ft(rec.paidAmount)}).</div>`;
  }
  if (!calc.final) {
    return `<div class="note info"><b>Már csak ${esc(B)} része hiányzik.</b> ${esc(PAYEE)} még összeszedi, mit evett-ivott ${esc(B)}. Amint beírja, itt lesz a végösszeg és az utalás adatai – nézz vissza később.</div>`;
  }
  if (rec.paidAt) {
    const changed = pc.changedSincePaid
      ? `<div class="note warn">Azóta változott az összeg: most <b>${ft(pc.due)}</b>, te ${ft(rec.paidAmount)}-ot jeleztél. Különbözet: <b>${ft(pc.due - rec.paidAmount)}</b>. Beszéld meg Vidivel.</div>` : "";
    return `${changed}<div class="note ok">${pc.due < 0
      ? `Rendben, elfogadtad. ${esc(PAYEE)} utal neked ${ft(-pc.due)}-ot.`
      : `Jelezted, hogy elutaltál <b>${ft(rec.paidAmount)}</b>-ot. ${esc(PAYEE)} visszaigazolására vár.`}</div>
      <button type="button" class="linkbtn" data-act="unpaid" ${busy ? "disabled" : ""}>Mégsem – visszavonom</button>`;
  }
  if (pc.due < 0) {
    return `<div class="note info">Te vetted a tortát és a virágot (${ft(DATA.gift.amount)}). A te részed ${ft(pc.total)}, ezért nem te utalsz: <b>${esc(PAYEE)} utal neked ${ft(-pc.due)}-ot.</b></div>
      <button type="button" class="btn primary" data-act="paid" ${busy ? "disabled" : ""}>Rendben, így jó</button>`;
  }
  const memo = `Harsi szülinap – ${pc.name}`;
  return `<div class="paybox">
    <div class="opt"><h3>Revolut</h3>
      <dl class="kv"><dt>Revtag</dt><dd><span class="v">@${esc(DATA.payee.revtag)}</span>${copyBtn(DATA.payee.revtag)}
        <a href="https://revolut.me/${esc(DATA.payee.revtag)}" target="_blank" rel="noopener">Megnyitás</a></dd>
      <dt>Összeg</dt><dd><span class="v">${ft(pc.due)}</span>${copyBtn(String(pc.due))}</dd></dl></div>
    <div class="opt"><h3>Banki átutalás</h3>
      <dl class="kv">
        <dt>Kedvezményezett</dt><dd><span class="v">${esc(DATA.payee.fullName)}</span></dd>
        <dt>Számlaszám</dt><dd><span class="v">${esc(DATA.payee.account)}</span>${copyBtn(DATA.payee.account.replace(/-/g, ""))}</dd>
        <dt>Összeg</dt><dd><span class="v">${ft(pc.due)}</span>${copyBtn(String(pc.due))}</dd>
        <dt>Közlemény</dt><dd><span class="v">${esc(memo)}</span>${copyBtn(memo)}</dd>
      </dl></div>
    <button type="button" class="btn primary" data-act="paid" ${busy ? "disabled" : ""}>Elutaltam ${ft(pc.due)}-ot</button>
  </div>`;
}

function viewPerson(pid) {
  ls.set("harsi-last", pid);
  const pc = liveFor(pid);
  const saved = !!pc.rec.submittedAt;
  const dirty = drafts[pid].dirty;
  const locked = !!(pc.rec.paidAt || pc.rec.receivedAt);
  const step2done = !!pc.rec.receivedAt || (pc.isPayee && saved);
  const lockNote = locked ? `<div class="note warn">${pc.rec.receivedAt ? "Ez már rendezve van." : "Már jelezted az utalást, ezért a tételek zárolva vannak."} Ha mégis módosítanál, ${pc.rec.receivedAt ? `szólj Vidinek` : "lent visszavonhatod"}.</div>` : "";
  const cats = DATA.categories.map((c) => `<h2>${esc(c.label)}</h2>
    <ul class="items">${DATA.items.filter((it) => it.cat === c.id).map((it) => itemRow(it, pid, locked)).join("")}</ul>`).join("");
  const shared = `<h2>Ezt mindenki közösen fizeti</h2>
    <div class="card"><ul class="shared-list">
      <li><span>${esc(B)} fogyasztása<small>${calc.final ? `${esc(PAYEE)} adta meg` : `${esc(PAYEE)} még összeszedi`}</small></span><span class="nowrap">${calc.final ? ft(calc.harsiNet) + " + 13%" : "függőben"}</span></li>
      ${DATA.shared.map((s) => `<li><span>${esc(s.name)}<small>${esc(s.desc)}</small></span><span class="nowrap">${ft(s.price)} + 13%</span></li>`).join("")}
      <li><span>Ajándék: ${esc(DATA.gift.label)}<small>${esc(GIFTER)} vette, szervízdíj nincs rajta</small></span><span class="nowrap">${ft(DATA.gift.amount)}</span></li>
    </ul><p class="lead" style="margin:10px 0 0;font-size:14px">Ezeket ${N} felé osztjuk – ${esc(B)} nem fizet.</p></div>`;
  const barBtn = locked
    ? `<button type="button" class="btn primary" data-act="toReceipt">Összesítő ↓</button>`
    : dirty || !saved
      ? `<button type="button" class="btn primary" data-act="save" ${busy ? "disabled" : ""}>${busy ? "Mentés…" : saved ? "Módosítás mentése" : "Mentés"}</button>`
      : `<button type="button" class="btn primary" data-act="toReceipt">${pc.isPayee ? "Összesítő ↓" : "Utalás ↓"}</button>`;
  return `${header(false)}<main class="wrap">
    <a class="back" href="#">← Másik név</a>
    <h1 class="page">Szia, ${esc(pc.name)}!</h1>
    <p class="lead">${pc.isPayee
      ? "Te fizetted a számlát. Jelöld be a saját fogyasztásodat, hogy kijöjjön, a többiek mennyivel tartoznak."
      : `Jelöld be, mit ettél és ittál. A fotóra koppintva megnézheted az ételt. Ha valami már elfogyott, látod, ki jelölte be – ha tévedés, beszéljétek meg.`}</p>
    <ol class="steps"><li class="${saved && !dirty ? "done" : "on"}">1. Mit fogyasztottál?</li><li class="${step2done ? "done" : saved && !dirty ? "on" : ""}">${pc.isPayee ? "2. Kész" : "2. Utalás"}</li></ol>
    ${lockNote}
    ${cats}
    ${shared}
    <h2>${pc.isPayee ? "A te részed" : "Mennyit kell utalnod?"}</h2>
    ${receiptCard(pc, saved && !dirty)}
    <div style="margin-top:22px">${payBlock(pc, dirty)}</div>
  </main>
  <div class="bar"><div class="wrap bar-in">
    <div class="bar-txt"><small>Saját: ${pc.ownCount} adag, szervízdíjjal</small><strong>${ft(pc.rows[0].total)}</strong></div>
    ${barBtn}
  </div></div>`;
}

function peopleList(admin) {
  return `<ul class="plist">${calc.people.map((pc) => {
    let amount = "–";
    if (pc.isPayee) amount = pc.rec.submittedAt ? ft(pc.total) : "–";
    else if (pc.rec.submittedAt) amount = calc.final ? (pc.due < 0 ? `−${ft(-pc.due)}` : ft(pc.due)) : `${ft(pc.due)}+`;
    const meta = [];
    if (pc.rec.submittedAt) meta.push(`saját: ${ft(pc.rows[0].total)}`);
    if (pc.isPayee) meta.push("ő fizette a számlát");
    if (pc.due < 0) meta.push(`${PAYEE} utal neki`);
    if (pc.changedSincePaid) meta.push(`<b style="color:var(--warn)">utalás óta változott (jelzett: ${ft(pc.rec.paidAmount)})</b>`);
    let acts = "";
    if (admin) {
      const b = [];
      if (pc.rec.paidAt && !pc.rec.receivedAt) b.push(`<button class="btn ok small" data-act="received" data-id="${pc.id}" data-v="1">${pc.due < 0 ? "Kifizettem neki" : "Megérkezett"}</button>`);
      if (!pc.isPayee && !pc.rec.paidAt && !pc.rec.receivedAt && pc.rec.submittedAt && calc.final && pc.due < 0) b.push(`<span class="pill">Még nem fogadta el</span>`);
      if (pc.rec.receivedAt) b.push(`<button class="btn ghost small" data-act="received" data-id="${pc.id}" data-v="0">Visszavon</button>`);
      if (pc.rec.paidAt || pc.rec.receivedAt) b.push(`<button class="btn ghost small" data-act="unlock" data-id="${pc.id}">Feloldás</button>`);
      if (pc.rec.submittedAt) b.push(`<button class="btn ghost small" data-act="clear" data-confirm="Biztos? Koppints újra" data-id="${pc.id}">Tételei törlése</button>`);
      if (b.length) acts = `<div class="acts">${b.join("")}</div>`;
    }
    return `<li><a class="pn" href="#p-${pc.id}">${esc(pc.name)}</a><span class="pa">${amount}</span>
      <div class="sub">${pill(pc)}${meta.length ? " " + meta.join(" · ") : ""}</div>${acts}</li>`;
  }).join("")}</ul>`;
}

function unclaimedBlock() {
  if (!calc.unclaimed.length && !calc.overclaimed.length) return `<div class="note ok">Minden tétel gazdára talált.</div>`;
  return `${calc.overclaimed.length ? `<div class="note warn"><b>Túl sokan jelölték:</b> ${calc.overclaimed.map((it) => esc(it.name)).join(", ")}</div>` : ""}
    ${calc.unclaimed.length ? `<div class="card"><ul class="shared-list">${calc.unclaimed.map((it) =>
      `<li><span>${esc(it.name)}<small>${it.left} adag × ${ft(it.price)}</small></span><span class="nowrap">${ft(it.left * it.price)}</span></li>`).join("")}</ul>
      <p class="lead" style="margin:10px 0 0;font-size:14px">Ha a tiéd, jelöld be a saját oldaladon.</p></div>` : ""}`;
}

function viewOverview() {
  const pct = Math.min(100, (calc.assignedNet / DATA.receiptNet) * 100);
  return `${header(false)}<main class="wrap">
    <a class="back" href="#">← Vissza</a>
    <h1 class="page">Ki mit vitt?</h1>
    <p class="lead">A blokkból kiosztva <b class="nowrap">${ft(calc.assignedNet)}</b> / <span class="nowrap">${ft(DATA.receiptNet)}</span> (a közös tételekkel és ${esc(B)} részével együtt).</p>
    <div class="progress" aria-hidden="true"><i style="width:${pct.toFixed(1)}%"></i></div>
    <h2>Emberek</h2>
    ${peopleList(false)}
    <h2>Gazdátlan tételek</h2>
    ${unclaimedBlock()}
    <h2>${esc(B)} fogyasztása</h2>
    ${calc.final ? `<div class="card"><ul class="shared-list">${calc.harsiLines.map((l) => `<li><span>${esc(l.name)}${l.q > 1 ? " ×" + l.q : ""}</span><span class="nowrap">${ft(l.net)}</span></li>`).join("") || "<li>Semmi</li>"}</ul></div>`
      : `<div class="note info">${esc(PAYEE)} még összeszedi.</div>`}
  </main>${footer()}`;
}

function viewAdmin() {
  if (!adminKey) return `${header(false)}<main class="wrap"><h1 class="page">Vidi pultja</h1><div class="note warn">Ehhez Vidi saját linkje kell.</div></main>`;
  const hNet = DATA.items.reduce((s, it) => s + (harsiDraft.items[it.id] || 0) * it.price, 0);
  const rows = DATA.items.map((it) => {
    const ic = calc.items.find((x) => x.id === it.id);
    const h = harsiDraft.items[it.id] || 0;
    const max = it.qty - ic.claimed;
    return `<li class="item${h ? " mine" : ""}">
      ${it.photo ? `<button class="thumb" type="button" data-act="photo" data-id="${it.id}" aria-label="fotó"><img src="${esc(it.photo)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('ph');this.remove()"></button>` : `<span class="thumb ph">${iconFor(it)}</span>`}
      <div class="info"><div class="nm">${esc(it.name)}</div>
        <div class="pr">${ft(it.price)} · blokkon ${it.qty} · mások: ${ic.claimed}${max - h > 0 ? ` · <b>gazdátlan: ${max - h}</b>` : ""}</div></div>
      <div class="stepper">
        <button type="button" id="hdec-${it.id}" data-act="hdec" data-id="${it.id}" aria-label="Kevesebb" ${busy || h <= 0 ? "disabled" : ""}>−</button>
        <output>${h}</output>
        <button type="button" class="plus" id="hinc-${it.id}" data-act="hinc" data-id="${it.id}" aria-label="Több" ${busy || h >= max ? "disabled" : ""}>+</button>
      </div></li>`;
  }).join("");
  const totalExpected = calc.people.reduce((s, p) => s + p.total, 0);
  return `${header(false)}<main class="wrap">
    <a class="back" href="#">← Vissza</a>
    <h1 class="page">Vidi pultja</h1>
    <p class="lead">Ezt a linket ne küldd tovább – innen lehet ${esc(B)} fogyasztását megadni és az utalásokat visszaigazolni.</p>
    <div class="stat">
      <div><small>Kiosztva a blokkból</small><b>${num(calc.assignedNet)}</b><small>/ ${num(DATA.receiptNet)} Ft</small></div>
      <div><small>Neked jár összesen</small><b>${num(calc.toVidi)}</b><small>beérkezett: ${num(calc.received)} Ft</small></div>
      <div><small>Petrának utalandó</small><b>${num(calc.fromVidi)}</b><small>Ft</small></div>
    </div>
    <h2>1. ${esc(B)} fogyasztása</h2>
    <p class="lead">Jelöld be, mit evett-ivott ${esc(B)}. Ez ${N} felé oszlik, szervízdíjjal. Most: <b class="nowrap">${ft(hNet)}</b> + 13% = <b class="nowrap">${ft(hNet * (1 + rate))}</b>, fejenként <b class="nowrap">${ft((hNet * (1 + rate)) / N)}</b>.</p>
    <ul class="items">${rows}</ul>
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px">
      <button class="btn primary" data-act="hsave" ${busy || !harsiDraft.dirty ? "disabled" : ""}>Mentés</button>
      <button class="btn ghost" data-act="hfill" ${busy ? "disabled" : ""}>Minden gazdátlant Harsihoz</button>
    </div>
    <h2>2. Véglegesítés</h2>
    ${calc.final
      ? `<div class="note ok"><b>Véglegesítve.</b> Mindenki látja a végösszegét és utalhat.</div>
         <button class="btn ghost" data-act="final" data-v="0" ${busy ? "disabled" : ""}>Visszavonom a véglegesítést</button>`
      : `<div class="note info">Amíg nem véglegesíted, senki nem tud utalni – csak bejelölni. Ha ${esc(B)} része megvan, nyomd meg.</div>
         <button class="btn primary" data-act="final" data-v="1" ${busy || harsiDraft.dirty ? "disabled" : ""}>Véglegesítem – mehetnek az utalások</button>`}
    <h2>3. Emberek és utalások</h2>
    ${peopleList(true)}
    <h2>Gazdátlan tételek</h2>
    ${unclaimedBlock()}
    <h2>Ellenőrzés</h2>
    <div class="card" style="font-size:15px">
      Mindenki összesen (kerekítés előtt): <b class="nowrap">${ft(totalExpected)}</b><br>
      Ennek kell lennie, ha minden ki van osztva: <b class="nowrap">${ft(DATA.receiptTotal + DATA.gift.amount)}</b> (blokk + ajándék)
      ${calc.complete ? `<div class="note ok" style="margin-bottom:0">Stimmel – minden tétel ki van osztva.</div>` : `<div class="note warn" style="margin-bottom:0">Még ${ft(DATA.receiptNet - calc.assignedNet)} (nettó) nincs kiosztva.</div>`}
    </div>
  </main>${footer()}
  ${harsiDraft.dirty ? `<div class="bar"><div class="wrap bar-in">
    <div class="bar-txt"><small>${esc(B)}: ${ft(hNet)} + 13%, fejenként</small><strong>${ft((hNet * (1 + rate)) / N)}</strong></div>
    <button type="button" class="btn primary" data-act="hsave" ${busy ? "disabled" : ""}>Mentés</button>
  </div></div>` : ""}`;
}

const footer = () => `<footer>Árak a Pingrumba blokkjáról · fotók: pingrumba.hu · <a href="${DATA.menuUrl}" target="_blank" rel="noopener">étlap</a></footer>`;

// ---------- kirajzolás ----------
function render() {
  const r = route();
  const focusId = document.activeElement?.id;
  let html;
  if (!state) html = `${header(r.view === "home")}<main class="wrap">${loadError
    ? `<div class="note warn">${esc(loadError)}</div><button class="btn primary" data-act="retry">Újra</button>`
    : `<div class="loading">Betöltés…</div>`}</main>`;
  else if (r.view === "person") html = viewPerson(r.id);
  else if (r.view === "overview") html = viewOverview();
  else if (r.view === "admin") html = viewAdmin();
  else html = viewHome();
  app.innerHTML = html;
  document.title = r.view === "person" ? `${personById[r.id].name} – ${DATA.title}` : DATA.title;
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

function openPhoto(id) {
  const it = itemById[id];
  if (!it?.photo) return;
  lb.querySelector("img").src = it.photo;
  lb.querySelector("img").alt = it.name;
  const cap = lb.querySelector("figcaption");
  cap.textContent = it.name;
  if (it.desc) { const s = document.createElement("small"); s.textContent = it.desc; cap.appendChild(s); }
  lb.classList.add("open");
  lb.querySelector(".x").focus();
}
const closePhoto = () => lb.classList.remove("open");

// ---------- események ----------
app.addEventListener("click", async (e) => {
  const cp = e.target.closest("[data-copy]");
  if (cp) {
    try { await navigator.clipboard.writeText(cp.dataset.copy); cp.textContent = "Másolva"; cp.classList.add("done"); setTimeout(() => { cp.textContent = "Másol"; cp.classList.remove("done"); }, 1800); }
    catch { toast("Nem sikerült másolni – jelöld ki kézzel."); }
    return;
  }
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  if (b.dataset.confirm && !b.dataset.armed) {
    b.dataset.armed = "1"; const t = b.textContent; b.textContent = b.dataset.confirm;
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = t; } }, 3500);
    return;
  }
  const r = route();
  const pid = r.id;
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case "retry": refresh(); break;
    case "photo": openPhoto(id); break;
    case "inc":
    case "dec": {
      const d = drafts[pid];
      const cur = d.items[id] || 0;
      const nxt = Math.max(0, cur + (b.dataset.act === "inc" ? 1 : -1));
      if (nxt) d.items[id] = nxt; else delete d.items[id];
      const srv = state.people[pid]?.items || {};
      d.dirty = JSON.stringify(Object.entries(d.items).sort()) !== JSON.stringify(Object.entries(srv).sort());
      render();
      break;
    }
    case "save": {
      const ok = await act("/api/person", { action: "save", id: pid, items: drafts[pid].items }, "Elmentve!");
      if (ok) { drafts[pid].dirty = false; setState(state); render(); document.getElementById("receipt")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
      break;
    }
    case "toReceipt": document.getElementById("receipt")?.scrollIntoView({ behavior: "smooth", block: "start" }); break;
    case "paid": await act("/api/person", { action: "paid", id: pid }, "Köszi, jelezve!"); break;
    case "unpaid": await act("/api/person", { action: "unpaid", id: pid }, "Visszavonva."); break;
    case "hinc":
    case "hdec": {
      const cur = harsiDraft.items[id] || 0;
      const nxt = Math.max(0, cur + (b.dataset.act === "hinc" ? 1 : -1));
      if (nxt) harsiDraft.items[id] = nxt; else delete harsiDraft.items[id];
      harsiDraft.dirty = true;
      render();
      break;
    }
    case "hfill":
      for (const it of calc.items) {
        const free = it.qty - it.claimed;
        if (free > 0) harsiDraft.items[it.id] = free;
      }
      harsiDraft.dirty = true;
      render();
      break;
    case "hsave": {
      const ok = await act("/api/admin", { key: adminKey, action: "harsi", items: harsiDraft.items }, `${B} fogyasztása elmentve.`);
      if (ok) { harsiDraft.dirty = false; setState(state); render(); }
      break;
    }
    case "final": await act("/api/admin", { key: adminKey, action: "final", value: b.dataset.v === "1" }, b.dataset.v === "1" ? "Véglegesítve – mehetnek az utalások." : "Véglegesítés visszavonva."); break;
    case "received": await act("/api/admin", { key: adminKey, action: "received", id, value: b.dataset.v === "1" }, "Rögzítve."); break;
    case "unlock": await act("/api/admin", { key: adminKey, action: "unlock", id }, "Feloldva."); break;
    case "clear": await act("/api/admin", { key: adminKey, action: "clear", id }, "Tételek törölve."); break;
  }
});

lb.addEventListener("click", (e) => { if (e.target === lb || e.target.closest("[data-lb-close]")) closePhoto(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePhoto(); });
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
setInterval(() => { if (document.visibilityState === "visible" && !busy) refresh(); }, 15000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });

render();
refresh();
}
