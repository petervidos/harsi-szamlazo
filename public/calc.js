// Közös számolás: a böngésző és a szerver is ezt használja.
import { DATA } from "./data.js";

// Mindig ezres tagolás (a magyar Intl a 4 jegyűeket nem tagolja, ami oszlopban zavaró).
export const num = (n) => {
  const r = Math.round(n);
  return (r < 0 ? "\u2212" : "") + String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
};
export const ft = (n) => num(n) + "\u00a0Ft";

export function cleanItems(items, data = DATA) {
  const out = {};
  if (!items || typeof items !== "object") return out;
  for (const it of data.items) {
    const q = Number(items[it.id]);
    if (Number.isInteger(q) && q > 0 && q <= it.qty) out[it.id] = q;
  }
  return out;
}

const netOf = (items, data) =>
  data.items.reduce((s, it) => s + (items?.[it.id] || 0) * it.price, 0);

// state = { people: { [id]: { items, submittedAt, paidAt, paidAmount, receivedAt } }, admin: { harsi } } — Harsi része akkor számít, ha van mentett tétele
export function compute(state, data = DATA) {
  const rate = data.serviceRate;
  const n = data.people.length;
  const admin = state?.admin || {};
  const harsi = admin.harsi || {};
  const final = Object.keys(harsi).length > 0;
  const recs = state?.people || {};
  const nameOf = Object.fromEntries(data.people.map((p) => [p.id, p.name]));

  const items = data.items.map((it) => {
    const claims = data.people
      .map((p) => ({ pid: p.id, name: p.name, q: recs[p.id]?.items?.[it.id] || 0 }))
      .filter((c) => c.q > 0);
    const claimed = claims.reduce((s, c) => s + c.q, 0);
    const h = harsi[it.id] || 0;
    return { ...it, claims, claimed, harsi: h, left: it.qty - claimed - h };
  });

  const harsiNet = netOf(harsi, data);
  const sharedNet = data.shared.reduce((s, it) => s + it.qty * it.price, 0);
  const giftAmount = data.gift.amount;

  const people = data.people.map((p) => {
    const rec = recs[p.id] || {};
    const own = rec.items || {};
    const ownNet = netOf(own, data);
    const rows = [
      { key: "own", label: "Saját fogyasztásod", net: ownNet, fee: ownNet * rate },
      { key: "harsi", label: `${data.birthday} fogyasztásából`, note: `1/${n}`, net: harsiNet / n, fee: (harsiNet * rate) / n, pending: !final },
      { key: "shared", label: "Ásványvíz + torta felszolgálása", note: `1/${n}`, net: sharedNet / n, fee: (sharedNet * rate) / n },
      { key: "gift", label: `Ajándék: ${data.gift.label}`, note: `1/${n}, szervízdíj nélkül`, net: giftAmount / n, fee: 0 },
    ];
    for (const r of rows) r.total = r.net + r.fee;
    const total = rows.reduce((s, r) => s + r.total, 0);
    const net = rows.reduce((s, r) => s + r.net, 0);
    const fee = rows.reduce((s, r) => s + r.fee, 0);
    const isPayee = p.id === data.payee.id;
    const credit = p.id === data.gift.paidBy ? giftAmount : 0;
    // due > 0: ennyit utal Vidinek; due < 0: Vidi utal neki ennyit; payee: 0.
    const due = isPayee ? 0 : Math.round(total - credit);
    const ownLines = data.items
      .filter((it) => own[it.id])
      .map((it) => ({ id: it.id, name: it.name, q: own[it.id], net: own[it.id] * it.price }));

    let status = "none";
    if (rec.submittedAt) status = "submitted";
    if (isPayee && rec.submittedAt) status = "done";
    if (rec.paidAt) status = "paid";
    if (rec.receivedAt) status = "received";

    return {
      id: p.id, name: p.name, rec, rows, net, fee, total, credit, due, isPayee,
      ownLines, ownCount: ownLines.reduce((s, l) => s + l.q, 0), status,
      changedSincePaid: rec.paidAt && rec.paidAmount !== due,
    };
  });

  const claimedNet = items.reduce((s, it) => s + it.claimed * it.price, 0);
  const assignedNet = claimedNet + harsiNet + sharedNet;
  const harsiLines = data.items
    .filter((it) => harsi[it.id])
    .map((it) => ({ id: it.id, name: it.name, q: harsi[it.id], net: harsi[it.id] * it.price }));

  const others = people.filter((p) => !p.isPayee);
  return {
    final, n, items, people, harsiNet, harsiLines, sharedNet, claimedNet, assignedNet,
    unclaimed: items.filter((it) => it.left > 0),
    overclaimed: items.filter((it) => it.left < 0),
    complete: assignedNet === data.receiptNet,
    // Pénzmozgás Vidi szemszögéből
    toVidi: others.filter((p) => p.due > 0).reduce((s, p) => s + p.due, 0),
    fromVidi: others.filter((p) => p.due < 0).reduce((s, p) => s - p.due, 0),
    received: others.filter((p) => p.due > 0 && p.rec.receivedAt).reduce((s, p) => s + p.due, 0),
    nameOf,
  };
}

export const STATUS = {
  none: "Még nem jelölt",
  submitted: "Bejelölte",
  done: "Ő fizette a számlát",
  paid: "Jelezte az utalást",
  received: "Rendezve",
};
