import { DATA } from "./data.js";
import { compute, ft } from "./calc.js";

{
const app = document.getElementById("app");
const lb = document.getElementById("lb");
const toastEl = document.getElementById("toast");
const N = DATA.people.length;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
const personById = Object.fromEntries(DATA.people.map((p) => [p.id, p]));
const itemById = Object.fromEntries(DATA.items.map((i) => [i.id, i]));

let state = null, calc = null, loadError = null, busy = false;
const drafts = {};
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
}
async function refresh() {
  try { setState((await api("/api/state")).state); loadError = null; }
  catch (e) { loadError = e.message; }
  render();
}
async function act(path, body, okMsg) {
  if (busy) return false;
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
  toast.t = setTimeout(() => (toastEl.className = "toast"), err ? 6000 : 2500);
}

// ---------- útvonalak: #p-név (tételek), #f-név (fizetés), #admin ----------
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("admin-")) {
    adminKey = h.slice(6);
    ls.set("harsi-admin-key", adminKey);
    history.replaceState(null, "", "#admin");
    return { view: "admin" };
  }
  if (h === "admin") return { view: "admin" };
  const m = h.match(/^([pf])-(.+)$/);
  if (m && personById[m[2]]) return { view: m[1] === "p" ? "pick" : "pay", id: m[2] };
  return { view: "home" };
}

// ---------- apró elemek ----------
const ICON = {
  glass: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l-1.5 17a1 1 0 0 1-1 .9h-7a1 1 0 0 1-1-.9z"/><path d="M6.6 9h10.8"/></svg>',
  cup: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/></svg>',
  beer: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h10v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2"/><path d="M5 7a2.5 2.5 0 0 1 2.5-3 3 3 0 0 1 5 0A2.5 2.5 0 0 1 15 7"/></svg>',
  scoop: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11a5 5 0 0 1 10 0"/><path d="M6 11h12l-6 10z"/></svg>',
};
const iconFor = (it) => it.kind === "coffee" || it.kind === "hot" ? ICON.cup : it.kind === "beer" ? ICON.beer : it.cat === "desszert" ? ICON.scoop : ICON.glass;
const candle = '<svg width="16" height="22" viewBox="0 0 22 30" aria-hidden="true"><path d="M11 1c3.5 4.5 3.5 8 0 10.5C7.5 9 7.5 5.5 11 1z" fill="#ff8aa3"/><rect x="8" y="12.5" width="6" height="17" rx="1.5" fill="#fbeef2"/><path d="M8 17l6-2.5M8 22l6-2.5M8 27l6-2.5" stroke="#c42e50" stroke-width="1.6"/></svg>';
const brandBar = () => `<header class="band"><div class="wrap"><a class="brand" href="#">${candle}${esc(DATA.title)}</a></div></header>`;
const footer = () => "";
const lineList = (lines) => lines.map((l) => esc(l.name) + (l.q > 1 ? " ×" + l.q : "")).join(", ");

function liveFor(pid) {
  const people = { ...state.people, [pid]: { ...(state.people[pid] || {}), items: drafts[pid].items } };
  return compute({ people }).people.find((p) => p.id === pid);
}
const CHECK = '<span class="ok" role="img" aria-label="kész"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg></span>';
const isDone = (pc) => pc.status === "paid" || pc.status === "received" || pc.status === "done";

// ---------- főoldal ----------
function viewHome() {
  return `<header class="band home"><div class="wrap">
      <div class="brand">${candle}${esc(DATA.venue)} · ${esc(DATA.date)}</div>
      <h1>${esc(DATA.title)}</h1>
    </div></header>
    <main class="wrap">
      <p class="home-lead">Válaszd ki a neved, jelöld be, mit <span class="nowrap">ettél-ittál</span>, és fizess! :)</p>
      <ul class="names">${calc.people.map((pc) => `<li><a class="name" href="#p-${pc.id}">
        <span>${esc(pc.name)}</span>${isDone(pc) ? CHECK : ""}</a></li>`).join("")}</ul>
    </main>${footer()}`;
}

// ---------- 1. képernyő: tételek ----------
function row(it, pid) {
  const ic = calc.items.find((x) => x.id === it.id);
  const mine = drafts[pid].items[it.id] || 0;
  const others = ic.claims.filter((c) => c.pid !== pid);
  const max = it.qty - others.reduce((s, c) => s + c.q, 0) - ic.harsi;
  const free = Math.max(0, max - mine);
  // Minden adag egy címke: más neve, „Te” vagy „szabad”.
  const chips = [
    ...others.flatMap((c) => Array(c.q).fill(`<span class="chip">${esc(c.name)}</span>`)),
    ...Array(mine).fill('<span class="chip me">Te</span>'),
    ...Array(free).fill('<span class="chip free">szabad</span>'),
  ].join("");
  const gone = !mine && free === 0;
  const say = [others.map((c) => c.name + (c.q > 1 ? " " + c.q : "")).join(", "), mine ? `tiéd ${mine}` : "", free ? `szabad ${free}` : ""].filter(Boolean).join("; ");
  const thumb = it.photo
    ? `<button class="thumb" type="button" data-act="photo" data-id="${it.id}" aria-label="${esc(it.name)} – fotó"><img src="${esc(it.photo)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('ph');this.remove()"></button>`
    : `<span class="thumb ph" aria-hidden="true">${iconFor(it)}</span>`;
  return `<li class="row${mine ? " mine" : ""}${gone ? " gone" : ""}"${free ? ` data-act="inc" data-id="${it.id}"` : ""}>
    ${thumb}
    <div class="txt"><span class="nm">${esc(it.name)}</span><span class="meta">${it.qty} adag × ${ft(it.price)}</span>
      <span class="chips" aria-label="${esc(say)}">${chips}</span></div>
    <div class="acts">
      ${mine ? `<button class="act" type="button" id="m-${it.id}" data-act="dec" data-id="${it.id}" aria-label="${esc(it.name)}: egyet vissza">−</button>` : ""}
      ${free ? `<button class="act plus" type="button" id="p-${it.id}" data-act="inc" data-id="${it.id}" aria-label="${esc(it.name)}: hozzáadás">+</button>` : ""}
    </div>
  </li>`;
}

function dueLabel(pc) {
  if (pc.isPayee) return ["A te részed", pc.total];
  if (pc.due < 0) return ["Vidi utal neked", -pc.due];
  return ["Fizetendő", pc.due];
}

function viewPick(pid) {
  const pc = liveFor(pid);
  if (pc.rec.paidAt || pc.rec.receivedAt) return viewPay(pid);
  ls.set("harsi-last", pid);
  const cats = DATA.categories.map((c) => {
    const list = DATA.items.filter((it) => it.cat === c.id && it.qty - (DATA.harsi[it.id] || 0) > 0);
    return `<h2>${esc(c.label)}</h2><ul class="items">${list.map((it) => row(it, pid)).join("")}</ul>`;
  }).join("");
  const [label, amount] = dueLabel(pc);
  return `${brandBar()}<main class="wrap has-bar">
    <a class="back" href="#">← Másik név</a>
    <h1 class="page">Szia ${esc(pc.name)}!</h1>
    <p class="lead">Jelöld ki, hogy mit <span class="nowrap">ettél-ittál</span>!</p>
    ${cats}
  </main>
  <div class="bar"><div class="wrap bar-in">
    <div><small>${label}</small><span class="money">${ft(amount)}</span></div>
    <button type="button" class="btn primary" data-act="next" ${busy ? "disabled" : ""}>${busy ? "Mentés…" : "Tovább →"}</button>
  </div></div>`;
}

// ---------- 2. képernyő: összesítő és utalás ----------
function receipt(pc) {
  const own = pc.ownLines.length ? lineList(pc.ownLines) : "semmi";
  const ownSub = pc.isPayee ? `${own} + ${esc(DATA.payeeExtras.map((x) => x.name).join(", "))}` : own;
  const totalLabel = pc.isPayee ? "A te részed" : pc.due < 0 ? `${esc(personById[DATA.payee.id].name)} utal neked` : "Utalandó";
  const totalVal = pc.isPayee ? pc.total : Math.abs(pc.due);
  return `<div class="receipt">
    <div class="line"><span>Amit <span class="nowrap">ettél-ittál</span><small>${ownSub}</small></span><span class="money">${ft(pc.ownNet)}</span></div>
    <div class="line"><span>Szervízdíj (13%)</span><span class="money">${ft(pc.ownFee)}</span></div>
    <div class="line"><span>Közös rész<small>${esc(DATA.birthday)} vacsorája, a torta felszolgálása, torta + virág – ${N} felé</small></span><span class="money">${ft(pc.common)}</span></div>
    ${pc.credit ? `<div class="line"><span>A torta és a virág, amit te vettél</span><span class="money">−${ft(pc.credit)}</span></div>` : ""}
    <div class="line total"><span>${totalLabel}</span><span class="money">${ft(totalVal)}</span></div>
  </div>`;
}

function copyBtn(value) {
  return `<button type="button" class="copy" data-copy="${esc(value)}">Másol</button>`;
}

function viewPay(pid) {
  const pc = calc.people.find((p) => p.id === pid);
  const rec = pc.rec;
  const locked = !!(rec.paidAt || rec.receivedAt);
  const back = locked ? `<a class="back" href="#">← Főoldal</a>` : `<a class="back" href="#p-${pid}">← Vissza a tételekhez</a>`;
  if (!rec.submittedAt) {
    return `${brandBar()}<main class="wrap">${back}
      <div class="note info">Előbb jelöld be, mit <span class="nowrap">ettél-ittál</span>.</div>
      <a class="btn primary" href="#p-${pid}">Tételek</a></main>`;
  }
  if (!pc.isPayee && pc.due >= 0 && (rec.paidAt || rec.receivedAt)) {
    return `${brandBar()}<main class="wrap"><div class="thanks">Köszi! :)</div></main>`;
  }
  let head, action = "";
  if (pc.isPayee) {
    head = `<h1 class="page">A te részed, ${esc(pc.name)}</h1><div class="big">${ft(pc.total)}</div>`;
    action = `<p class="hint">Te fizetted a számlát, neked nincs utalnivalód.</p>${adminKey ? `<a class="btn ghost" href="#admin">Vidi pultja →</a>` : ""}`;
  } else if (pc.due < 0) {
    head = `<h1 class="page">${esc(pc.name)}, Vidi utal neked</h1><div class="big">${ft(-pc.due)}</div>`;
    action = rec.receivedAt
      ? `<div class="note ok">Vidi elutalta. Rendezve ✓</div>`
      : `<p class="hint">Neked nincs teendőd – Vidi elutalja.</p>`;
  } else {
    head = `<h1 class="page">${esc(pc.name)}, ennyit kell utalnod</h1><div class="big">${ft(pc.due)}</div>`;
    action = `<div class="pay"><h3>Utald Vidinek</h3>
        <dl class="kv">
          <dt>Revolut</dt><dd><a class="v" href="https://revolut.me/${esc(DATA.payee.revtag)}" target="_blank" rel="noopener">@${esc(DATA.payee.revtag)}</a></dd>
          <dt>Bankszámla</dt><dd><span class="v">${esc(DATA.payee.account)}</span>${copyBtn(DATA.payee.account.replace(/-/g, ""))}</dd>
        </dl>
        <button type="button" class="btn primary wide" data-act="paid" ${busy ? "disabled" : ""}>Elutaltam</button>
      </div>`;
  }
  return `${brandBar()}<main class="wrap">${back}${head}${receipt(pc)}${action}</main>${footer()}`;
}

// ---------- Vidi pultja ----------
function viewAdmin() {
  if (!adminKey) return `${brandBar()}<main class="wrap"><h1 class="page">Vidi pultja</h1><div class="note info">Ehhez Vidi saját linkje kell.</div></main>`;
  const unclaimedFt = calc.unclaimed.reduce((s, it) => s + it.left * it.price, 0);
  const people = calc.people.map((pc) => {
    let amount = "–", st = "még nem jelölt", ok = false;
    const b = [];
    if (pc.rec.submittedAt) {
      if (pc.isPayee) { amount = ft(pc.total); st = "a te részed"; ok = true; }
      else if (pc.due < 0) {
        amount = "−" + ft(-pc.due);
        if (pc.rec.receivedAt) { st = "kifizetted ✓"; ok = true; }
        else { st = "neked kell utalnod neki"; b.push(`<button class="btn primary small" data-act="received" data-id="${pc.id}">Kifizettem neki</button>`); }
      } else {
        amount = ft(pc.due);
        if (pc.rec.receivedAt) { st = "megérkezett ✓"; ok = true; }
        else if (pc.rec.paidAt) { st = `utalt ${ft(pc.rec.paidAmount)}-ot – ellenőrizd`; b.push(`<button class="btn primary small" data-act="received" data-id="${pc.id}">Megérkezett</button>`); }
        else st = "bejelölte, még nem utalt";
      }
      b.push(`<button class="linkbtn" data-act="clear" data-id="${pc.id}" data-confirm="Biztos? Koppints újra">törlés</button>`);
    }
    return `<li><a class="pn" href="#p-${pc.id}">${esc(pc.name)}</a><span class="money">${amount}</span>
      <span class="st${ok ? " ok" : ""}">${esc(st)}</span>${b.length ? `<div class="acts">${b.join("")}</div>` : ""}</li>`;
  }).join("");
  return `${brandBar()}<main class="wrap">
    <a class="back" href="#">← Főoldal</a>
    <h1 class="page">Vidi pultja</h1>
    <p class="lead">Ezt a linket ne küldd tovább.</p>
    <div class="stats">
      <div><small>Beérkezett</small><b>${ft(calc.received)}</b><small>/ ${ft(calc.toVidi)}</small></div>
      <div><small>Petrának utalsz</small><b>${ft(calc.toGifter)}</b></div>
      <div><small>Gazdátlan</small><b>${calc.unclaimed.reduce((s, it) => s + it.left, 0)} adag</b><small>${ft(unclaimedFt)}</small></div>
    </div>
    <h2>Emberek</h2>
    <ul class="plist">${people}</ul>
    <h2>Gazdátlan tételek</h2>
    ${calc.unclaimed.length
      ? `<ul class="simple">${calc.unclaimed.map((it) => `<li><span>${esc(it.name)}${it.left > 1 ? " ×" + it.left : ""}</span><span class="nowrap">${ft(it.left * it.price)}</span></li>`).join("")}</ul>`
      : `<div class="note ok">Minden tétel gazdára talált.</div>`}
    <div style="margin-top:28px"><button class="btn ghost" data-act="reset" data-confirm="Biztos? Minden jelölés törlődik – koppints újra" ${busy ? "disabled" : ""}>Teszt adatok törlése</button></div>
  </main>${footer()}`;
}

// ---------- kirajzolás ----------
function render() {
  const r = route();
  const focusId = document.activeElement?.id;
  let html;
  if (!state) html = `${r.view === "home" ? `<header class="band home"><div class="wrap"><h1>${esc(DATA.title)}</h1></div></header>` : brandBar()}<main class="wrap">${loadError
    ? `<div class="note info">${esc(loadError)}</div><button class="btn primary" data-act="retry">Újra</button>`
    : `<div class="loading">Betöltés…</div>`}</main>`;
  else if (r.view === "pick") html = viewPick(r.id);
  else if (r.view === "pay") html = viewPay(r.id);
  else if (r.view === "admin") html = viewAdmin();
  else html = viewHome();
  app.innerHTML = html;
  document.title = r.id ? `${personById[r.id].name} – ${DATA.title}` : DATA.title;
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  fitTitle();
}
function fitTitle() {
  const h = document.querySelector(".band.home h1");
  if (!h) return;
  h.style.fontSize = "";
  let fs = parseFloat(getComputedStyle(h).fontSize);
  while (h.scrollWidth > h.clientWidth && fs > 12) { fs -= 0.5; h.style.fontSize = fs + "px"; }
}

function openPhoto(id) {
  const it = itemById[id];
  if (!it?.photo) return;
  const img = lb.querySelector("img");
  img.src = it.photo; img.alt = it.name;
  const cap = lb.querySelector("figcaption");
  cap.textContent = it.name;
  if (it.desc) { const s = document.createElement("small"); s.textContent = it.desc; cap.appendChild(s); }
  lb.classList.add("open");
  lb.querySelector(".x").focus();
}
const closePhoto = () => lb.classList.remove("open");

function setMine(pid, id, delta) {
  const d = drafts[pid];
  const ic = calc.items.find((x) => x.id === id);
  const others = ic.claims.filter((c) => c.pid !== pid).reduce((s, c) => s + c.q, 0);
  const max = ic.qty - others - ic.harsi;
  const nxt = Math.min(max, Math.max(0, (d.items[id] || 0) + delta));
  if (nxt === (d.items[id] || 0)) return;
  if (nxt) d.items[id] = nxt; else delete d.items[id];
  const srv = state.people[pid]?.items || {};
  d.dirty = JSON.stringify(Object.entries(d.items).sort()) !== JSON.stringify(Object.entries(srv).sort());
  render();
}

// ---------- események ----------
app.addEventListener("click", async (e) => {
  const cp = e.target.closest("[data-copy]");
  if (cp) {
    try { await navigator.clipboard.writeText(cp.dataset.copy); cp.textContent = "Másolva"; cp.classList.add("done"); setTimeout(() => { cp.textContent = "Másol"; cp.classList.remove("done"); }, 1800); }
    catch { toast("Nem sikerült másolni – jelöld ki kézzel."); }
    return;
  }
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled || busy) return;
  if (b.dataset.confirm && !b.dataset.armed) {
    b.dataset.armed = "1"; const t = b.textContent; b.textContent = b.dataset.confirm;
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = t; } }, 3500);
    return;
  }
  const pid = route().id;
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case "retry": refresh(); break;
    case "photo": openPhoto(id); break;
    case "inc": setMine(pid, id, 1); break;
    case "dec": setMine(pid, id, -1); break;
    case "next": {
      const saved = state.people[pid]?.submittedAt;
      if (drafts[pid].dirty || !saved) {
        const ok = await act("/api/person", { action: "save", id: pid, items: drafts[pid].items });
        if (!ok) break;
        drafts[pid].dirty = false; setState(state);
      }
      location.hash = "#f-" + pid;
      break;
    }
    case "paid": await act("/api/person", { action: "paid", id: pid }); break;
    case "received": await act("/api/admin", { key: adminKey, action: "received", id }, "Rögzítve."); break;
    case "clear": await act("/api/admin", { key: adminKey, action: "clear", id }, "Törölve."); delete drafts[id]; setState(state); render(); break;
    case "reset": {
      const ok = await act("/api/admin", { key: adminKey, action: "reset" }, "Teszt adatok törölve.");
      if (ok) { for (const k of Object.keys(drafts)) delete drafts[k]; setState(state); render(); }
      break;
    }
  }
});

lb.addEventListener("click", (e) => { if (e.target === lb || e.target.closest("[data-lb-close]")) closePhoto(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePhoto(); });
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
window.addEventListener("resize", fitTitle);
document.fonts?.ready.then(fitTitle);
document.fonts?.addEventListener?.("loadingdone", fitTitle);
window.addEventListener("load", fitTitle);
setInterval(() => { if (document.visibilityState === "visible" && !busy) refresh(); }, 30000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });

render();
refresh();
}
