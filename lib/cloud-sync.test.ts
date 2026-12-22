import { test } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mergeDocs, type SyncBase, type SyncDoc } from "./cloud-merge.ts";
import { syncCloud, trustedBase, updateMuscu, type CloudDoc } from "./cloud-sync.ts";
import { EMPTY_MUSCU, type MuscuData } from "./muscu-sync.ts";

type Row = { user_id: string; data: CloudDoc; updated_at: string };

// Table app_states en mémoire : juste ce que syncCloud utilise.
function fakeTable(start?: Row) {
  const db = { row: start ?? null as Row | null, writes: 0, beforeWrite: null as null | (() => void) };
  const client = { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.row ? structuredClone(db.row) : null, error: null }) }) }),
    update: (v: Partial<Row>) => ({ eq: () => ({ eq: (_c: string, at: string) => ({ select: async () => {
      db.beforeWrite?.(); db.beforeWrite = null;
      if (!db.row || db.row.updated_at !== at) return { data: [], error: null };
      db.row = { ...db.row, ...structuredClone(v) } as Row; db.writes++;
      return { data: [{ user_id: "u" }], error: null };
    } }) }) }),
    insert: async (v: Row) => { if (db.row) return { error: { code: "23505", message: "doublon" } }; db.row = structuredClone(v); db.writes++; return { error: null }; },
  }) };
  return { db, client: client as unknown as SupabaseClient };
}

function device(doc: SyncDoc) {
  const d = { doc, base: null as SyncBase | null, muscu: EMPTY_MUSCU as MuscuData };
  const sync = async (client: SupabaseClient) => {
    const r = await syncCloud(client, "u", d.base, {
      read: () => d.doc, apply: (remote, base) => { d.doc = mergeDocs(d.doc, remote, base); },
      readMuscu: () => d.muscu, writeMuscu: m => { d.muscu = m; },
    });
    if (r.ok) d.base = r.base;
    await new Promise(r2 => setTimeout(r2, 2)); // deux écritures ne portent jamais la même date
    return r;
  };
  return Object.assign(d, { sync });
}
const log = (id: string) => ({ id });
const ids = (d?: SyncDoc) => (d?.logs ?? []).map(l => l.id).sort();

test("ancien téléphone ouvert après l'ordinateur : tout le monde finit avec tout", async () => {
  const { db, client } = fakeTable();
  const pc = device({ logs: [log("vieux"), log("lundi"), log("mardi")] });
  const tel = device({ logs: [log("vieux")] });
  await pc.sync(client);
  await tel.sync(client);
  assert.deepEqual(ids(tel.doc), ["lundi", "mardi", "vieux"]);
  assert.deepEqual(ids(db.row!.data), ["lundi", "mardi", "vieux"]);
});

test("rien n'est réécrit quand rien n'a changé", async () => {
  const { db, client } = fakeTable();
  const pc = device({ logs: [log("a")] });
  await pc.sync(client);
  const r = await pc.sync(client);
  assert.ok(r.ok && !r.wrote);
  assert.equal(db.writes, 1);
});

test("suppression sur un appareil : suivie sur l'autre", async () => {
  const { client } = fakeTable();
  const pc = device({ logs: [log("a"), log("b")] }), tel = device({ logs: [] });
  await pc.sync(client); await tel.sync(client);
  tel.doc = { ...tel.doc, logs: [log("b")] };
  await tel.sync(client); await pc.sync(client);
  assert.deepEqual(ids(pc.doc), ["b"]);
});

test("deux appareils écrivent en même temps : aucun ajout perdu", async () => {
  const { db, client } = fakeTable();
  const pc = device({ logs: [log("a")] });
  await pc.sync(client);
  pc.doc = { logs: [log("a"), log("pc")] };
  db.beforeWrite = () => { const at = new Date(Date.now() + 1000).toISOString(); db.row = { ...db.row!, data: { ...db.row!.data, logs: [log("a"), log("tel")], savedAt: at }, updated_at: at }; };
  const r = await pc.sync(client);
  assert.ok(r.ok);
  assert.deepEqual(ids(db.row!.data), ["a", "pc", "tel"]);
  assert.deepEqual(ids(pc.doc), ["a", "pc", "tel"]);
});

test("une ancienne version de l'appli écrase le cloud : les données de cet appareil restent", async () => {
  const { db, client } = fakeTable();
  const pc = device({ logs: [log("a"), log("b")] });
  await pc.sync(client);
  db.row = { user_id: "u", data: { ...db.row!.data, logs: [log("a")] }, updated_at: new Date(Date.now() + 5000).toISOString() };
  await pc.sync(client);
  assert.deepEqual(ids(pc.doc), ["a", "b"]);
  assert.deepEqual(ids(db.row!.data), ["a", "b"]);
});

test("rien à sauvegarder : aucune ligne créée", async () => {
  const { db, client } = fakeTable();
  assert.ok((await device({ logs: [] }).sync(client)).ok);
  assert.equal(db.row, null);
});

test("base fiable seulement si savedAt correspond à la ligne", () => {
  const base = { logs: { a: "1" } };
  assert.equal(trustedBase({ savedAt: "2026-12-22T00:00:00.123Z" }, "2026-12-22T00:00:00.123+00:00", base), base);
  assert.equal(trustedBase({ savedAt: "2026-12-21T00:00:00.000Z" }, "2026-12-22T00:00:00.123+00:00", base), null);
  assert.equal(trustedBase({}, "2026-12-22T00:00:00.123+00:00", base), null);
});

test("séance envoyée par le coach pendant que le client enregistre : rien n'est perdu", async () => {
  const { db, client } = fakeTable();
  const tel = device({ logs: [log("a")] });
  await tel.sync(client);
  db.beforeWrite = () => { const at = new Date(Date.now() + 1000).toISOString(); db.row = { ...db.row!, data: { ...db.row!.data, logs: [log("a"), log("b")], savedAt: at }, updated_at: at }; };
  assert.equal(await updateMuscu(client, "u", m => ({ ...EMPTY_MUSCU, ...m, program: "ppl", programAt: 1 })), null);
  assert.deepEqual(ids(db.row!.data), ["a", "b"]);
  assert.equal(db.row!.data.muscu!.program, "ppl");
  assert.notEqual(trustedBase(db.row!.data, db.row!.updated_at, {}), null);
});
