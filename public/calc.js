// Közös számolás: a böngésző és a szerver is ezt használja.
import { DATA } from "./data.js";

// Mindig ezres tagolás (a magyar Intl a 4 jegyűeket nem tagolja).
export const num = (n) => {
  const r = Math.round(n);
  return (r < 0 ? "−" : "") + String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
};
export const ft = (n) => num(n) + " Ft";

export function cleanItems(items, data = DATA) {
  const out = {};
  if (!items || typeof items !== "object") return out;
  for (const it of data.items) {
    const q = Number(items[it.id]);
    if (Number.isInteger(q) && q > 0 && q <= it.qty) out[it.id] = q;
  }
  return out;
}

const netOf = (items, data) => data.items.reduce((s, it) => s + (items?.[it.id] || 0) * it.price, 0);
const sumOf = (list) => list.reduce((s, it) => s + it.qty * it.price, 0);

// state = { people: { [id]: { items, submittedAt, paidAt, paidAmount, receivedAt } } }
export function compute(state, data = DATA) {
  const rate = data.serviceRate;
  const n = data.people.length;
  const recs = state?.people || {};
  const harsi = data.harsi;

  const items = data.items.map((it) => {
    const claims = data.people
      .map((p) => ({ pid: p.id, name: p.name, q: recs[p.id]?.items?.[it.id] || 0 }))
      .filter((c) => c.q > 0);
    const claimed = claims.reduce((s, c) => s + c.q, 0);
    const h = harsi[it.id] || 0;
    return { ...it, claims, claimed, harsi: h, left: it.qty - claimed - h };
  });

  const harsiNet = netOf(harsi, data);
  const sharedNet = sumOf(data.shared);
  const extrasNet = sumOf(data.payeeExtras);
  // Fejenkénti közös rész: Harsi + torta felszolgálása (szervízdíjjal) + ajándék (szervízdíj nélkül).
  const common = ((harsiNet + sharedNet) * (1 + rate) + data.gift.amount) / n;

  const people = data.people.map((p) => {
    const rec = recs[p.id] || {};
    const own = rec.items || {};
    const isPayee = p.id === data.payee.id;
    const ownNet = netOf(own, data) + (isPayee ? extrasNet : 0);
    const ownFee = ownNet * rate;
    const total = ownNet + ownFee + common;
    const credit = p.id === data.gift.paidBy ? data.gift.amount : 0;
    // due > 0: ennyit utal Vidinek; due < 0: Vidi utal neki ennyit; Vidinél 0.
    const due = isPayee ? 0 : Math.round(total - credit);
    const ownLines = data.items
      .filter((it) => own[it.id])
      .map((it) => ({ id: it.id, name: it.name, q: own[it.id] }));
    let status = "none";
    if (rec.submittedAt) status = isPayee ? "done" : "submitted";
    if (rec.paidAt) status = "paid";
    if (rec.receivedAt) status = "received";
    return { id: p.id, name: p.name, rec, isPayee, ownNet, ownFee, common, total, credit, due, ownLines, status };
  });

  const claimedNet = items.reduce((s, it) => s + it.claimed * it.price, 0);
  const assignedNet = claimedNet + harsiNet + sharedNet + extrasNet;
  const others = people.filter((p) => !p.isPayee);
  return {
    items, people, common,
    assignedNet,
    unclaimed: items.filter((it) => it.left > 0),
    complete: assignedNet === data.receiptNet,
    toVidi: others.filter((p) => p.due > 0 && p.rec.submittedAt).reduce((s, p) => s + p.due, 0),
    received: others.filter((p) => p.due > 0 && p.rec.receivedAt).reduce((s, p) => s + p.due, 0),
    toGifter: others.filter((p) => p.due < 0 && p.rec.submittedAt).reduce((s, p) => s - p.due, 0),
  };
}
