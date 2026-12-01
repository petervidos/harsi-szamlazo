import { getStore } from "@netlify/blobs";
import { DATA } from "../../public/data.js";
import { compute, cleanItems } from "../../public/calc.js";

// Vidi pultjának kulcsa. Netlify-on felülírható az ADMIN_KEY környezeti változóval.
const ADMIN_KEY = process.env.ADMIN_KEY || "n_jNgiPNjqxHEM9b";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const fail = (error, status = 400) => json({ error }, status);

export async function loadState(store) {
  const people = {};
  await Promise.all(
    DATA.people.map(async (p) => {
      people[p.id] = (await store.get("person/" + p.id, { type: "json" })) || {};
    })
  );
  return { people };
}

// Hány adag szabad még egy tételből, ha `pid` saját jelölését nem számoljuk.
function capacityErrors(state, wanted, pid) {
  const errs = [];
  for (const it of DATA.items) {
    const q = wanted[it.id] || 0;
    if (!q) continue;
    let taken = DATA.harsi[it.id] || 0;
    for (const p of DATA.people) if (p.id !== pid) taken += state.people[p.id]?.items?.[it.id] || 0;
    if (taken + q > it.qty) errs.push(`${it.name} (szabad: ${Math.max(0, it.qty - taken)})`);
  }
  return errs;
}

async function personAction(body, state, store) {
  const p = DATA.people.find((x) => x.id === body.id);
  if (!p) return fail("Ismeretlen név.");
  const rec = { ...(state.people[p.id] || {}) };
  const now = new Date().toISOString();

  if (body.action === "save") {
    if (rec.paidAt || rec.receivedAt) return fail("Már jelezted az utalást. Ha módosítanál, szólj Vidinek.", 409);
    const items = cleanItems(body.items);
    const errs = capacityErrors(state, items, p.id);
    if (errs.length) return fail("Közben valaki más bejelölte: " + errs.join(", "), 409);
    rec.items = items;
    rec.submittedAt = rec.submittedAt || now;
    rec.updatedAt = now;
  } else if (body.action === "paid") {
    if (p.id === DATA.payee.id) return fail("Te fizetted a számlát, neked nincs utalnivalód.");
    if (!rec.submittedAt) return fail("Előbb jelöld be, mit fogyasztottál.");
    const me = compute({ people: { ...state.people, [p.id]: rec } }).people.find((x) => x.id === p.id);
    rec.paidAt = now;
    rec.paidAmount = me.due;
  } else return fail("Ismeretlen művelet.");

  await store.setJSON("person/" + p.id, rec);
  state.people[p.id] = rec;
  return json({ state });
}

async function adminAction(body, state, store) {
  const who = body.id && DATA.people.find((x) => x.id === body.id);
  switch (body.action) {
    case "check":
      return json({ ok: true, state });
    case "received": {
      if (!who) return fail("Ismeretlen név.");
      const rec = { ...(state.people[who.id] || {}), receivedAt: new Date().toISOString() };
      await store.setJSON("person/" + who.id, rec);
      state.people[who.id] = rec;
      return json({ state });
    }
    case "clear": {
      if (!who) return fail("Ismeretlen név.");
      await store.delete("person/" + who.id);
      state.people[who.id] = {};
      return json({ state });
    }
    case "reset": {
      // Teszt adatok törlése: mindenki jelölése és utalása törlődik.
      await Promise.all(DATA.people.map((p) => store.delete("person/" + p.id)));
      for (const p of DATA.people) state.people[p.id] = {};
      return json({ state });
    }
    default:
      return fail("Ismeretlen művelet.");
  }
}

export async function handle(req, store) {
  const url = new URL(req.url);
  try {
    if (req.method === "GET" && url.pathname === "/api/state") return json({ state: await loadState(store) });
    if (req.method !== "POST") return fail("Nem támogatott kérés.", 405);
    let body;
    try { body = await req.json(); } catch { return fail("Hibás kérés."); }
    const state = await loadState(store);
    if (url.pathname === "/api/person") return await personAction(body, state, store);
    if (url.pathname === "/api/admin") {
      if (body.key !== ADMIN_KEY) return fail("Ehhez Vidi kulcsa kell.", 403);
      return await adminAction(body, state, store);
    }
    return fail("Nincs ilyen végpont.", 404);
  } catch (e) {
    console.error(e);
    return fail("Szerverhiba, próbáld újra pár másodperc múlva.", 500);
  }
}

export default async (req) => handle(req, getStore({ name: "harsi-szamla", consistency: "strong" }));

export const config = { path: "/api/*" };
