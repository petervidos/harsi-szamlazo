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
  const admin = (await store.get("admin", { type: "json" })) || {};
  return { people, admin };
}

// Mennyi maradt egy tételből, ha `skip` saját foglalását nem számoljuk.
function capacityErrors(state, wanted, skipPid, harsiOverride) {
  const harsi = harsiOverride || state.admin.harsi || {};
  const errs = [];
  for (const it of DATA.items) {
    const q = wanted[it.id] || 0;
    if (!q) continue;
    let taken = harsiOverride && skipPid === "__harsi__" ? 0 : harsi[it.id] || 0;
    for (const p of DATA.people) if (p.id !== skipPid) taken += state.people[p.id]?.items?.[it.id] || 0;
    if (taken + q > it.qty) errs.push(`${it.name}: csak ${Math.max(0, it.qty - taken)} adag szabad`);
  }
  return errs;
}

async function personAction(body, state, store) {
  const p = DATA.people.find((x) => x.id === body.id);
  if (!p) return fail("Ismeretlen név.");
  const key = "person/" + p.id;
  const rec = { ...(state.people[p.id] || {}) };
  const now = new Date().toISOString();

  if (body.action === "save") {
    if (rec.receivedAt) return fail("Ez már rendezve van. Ha módosítanál, szólj Vidinek.", 409);
    if (rec.paidAt) return fail("Már jelezted az utalást. Ha módosítanál, előbb vond vissza.", 409);
    const items = cleanItems(body.items);
    const errs = capacityErrors(state, items, p.id);
    if (errs.length) return fail("Valaki közben elvitte: " + errs.join("; "), 409);
    rec.items = items;
    rec.submittedAt = rec.submittedAt || now;
    rec.updatedAt = now;
  } else if (body.action === "paid") {
    if (p.id === DATA.payee.id) return fail("Te fizetted a számlát, neked nincs utalnivalód.");
    if (!rec.submittedAt) return fail("Előbb mentsd el, mit fogyasztottál.");
    if (!Object.keys(state.admin.harsi || {}).length) return fail(`A végösszeg még nem végleges: Vidi még nem adta meg ${DATA.birthday} fogyasztását.`, 409);
    const me = compute({ ...state, people: { ...state.people, [p.id]: rec } }).people.find((x) => x.id === p.id);
    rec.paidAt = now;
    rec.paidAmount = me.due;
  } else if (body.action === "unpaid") {
    if (rec.receivedAt) return fail("Vidi már visszaigazolta. Ha hiba van, szólj neki.", 409);
    delete rec.paidAt;
    delete rec.paidAmount;
  } else return fail("Ismeretlen művelet.");

  await store.setJSON(key, rec);
  state.people[p.id] = rec;
  return json({ state });
}

async function adminAction(body, state, store) {
  const admin = { ...state.admin };
  const now = new Date().toISOString();
  const who = body.id && DATA.people.find((x) => x.id === body.id);

  switch (body.action) {
    case "check":
      return json({ ok: true, state });
    case "harsi": {
      const items = cleanItems(body.items);
      const errs = capacityErrors(state, items, "__harsi__", items);
      if (errs.length) return fail("Túl sok: " + errs.join("; "), 409);
      admin.harsi = items;
      break;
    }
    case "reset": {
      // Teszt adatok törlése: minden ember adata törlődik, Harsi fogyasztása marad.
      await Promise.all(DATA.people.map((p) => store.delete("person/" + p.id)));
      for (const p of DATA.people) state.people[p.id] = {};
      return json({ state });
    }
    case "received":
    case "unlock":
    case "clear": {
      if (!who) return fail("Ismeretlen név.");
      const rec = { ...(state.people[who.id] || {}) };
      if (body.action === "received") {
        if (body.value) rec.receivedAt = now;
        else delete rec.receivedAt;
      } else if (body.action === "unlock") {
        delete rec.paidAt; delete rec.paidAmount; delete rec.receivedAt;
      } else {
        for (const k of Object.keys(rec)) delete rec[k];
      }
      await store.setJSON("person/" + who.id, rec);
      state.people[who.id] = rec;
      return json({ state });
    }
    default:
      return fail("Ismeretlen művelet.");
  }
  await store.setJSON("admin", admin);
  state.admin = admin;
  return json({ state });
}

export async function handle(req, store) {
  const url = new URL(req.url);
  try {
    if (req.method === "GET" && url.pathname === "/api/state") {
      return json({ state: await loadState(store) });
    }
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
