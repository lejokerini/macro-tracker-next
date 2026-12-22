import { test } from "node:test";
import assert from "node:assert/strict";
import { fingerprint, mergeDocs, sameSync, syncBase, type SyncDoc } from "./cloud-merge.ts";

const log = (id: string, qty = 100) => ({ id, qty, foodId: "riz", date: "2026-12-20" });
const ids = (d: SyncDoc, k: "logs" | "weights" = "logs") => d[k]!.map(x => x.id).sort();

test("un vieil appareil ouvert sans base n'efface rien dans le cloud", () => {
  const old = { logs: [log("a")], weights: [] };
  const cloud = { logs: [log("a"), log("b"), log("c")], weights: [{ id: "w", weightKg: 75 }] };
  const m = mergeDocs(old, cloud, null);
  assert.deepEqual(ids(m), ["a", "b", "c"]);
  assert.deepEqual(ids(m, "weights"), ["w"]);
});

test("les ajouts faits de chaque côté sont gardés, les plus récents à la fin", () => {
  const start = { logs: [log("a")] };
  const m = mergeDocs({ logs: [log("a"), log("local")] }, { logs: [log("a"), log("cloud")] }, syncBase(start));
  assert.deepEqual(m.logs.map(x => x.id), ["a", "cloud", "local"]);
});

test("une suppression est suivie des deux côtés", () => {
  const base = syncBase({ logs: [log("a"), log("b"), log("c")] });
  assert.deepEqual(ids(mergeDocs({ logs: [log("b"), log("c")] }, { logs: [log("a"), log("c")] }, base)), ["c"]);
});

test("une ligne modifiée ici et supprimée ailleurs est gardée", () => {
  const base = syncBase({ logs: [log("a")] });
  assert.deepEqual(mergeDocs({ logs: [log("a", 250)] }, { logs: [] }, base).logs, [log("a", 250)]);
  assert.deepEqual(mergeDocs({ logs: [] as ReturnType<typeof log>[] }, { logs: [log("a", 250)] }, base).logs, [log("a", 250)]);
});

test("modification : le côté qui a changé l'emporte", () => {
  const base = syncBase({ logs: [log("a", 100)] });
  assert.equal(mergeDocs({ logs: [log("a", 100)] }, { logs: [log("a", 200)] }, base).logs[0].qty, 200);
  assert.equal(mergeDocs({ logs: [log("a", 300)] }, { logs: [log("a", 100)] }, base).logs[0].qty, 300);
  assert.equal(mergeDocs({ logs: [log("a", 300)] }, { logs: [log("a", 200)] }, base).logs[0].qty, 300);
  assert.equal(mergeDocs({ logs: [log("a", 300)] }, { logs: [log("a", 200)] }, null).logs[0].qty, 200);
});

test("tout vider sur un appareil synchronisé vide aussi le cloud, sans base le cloud est rendu", () => {
  const cloud = { logs: [log("a"), log("b")] };
  const empty = { logs: [] as ReturnType<typeof log>[] };
  assert.equal(mergeDocs(empty, cloud, syncBase(cloud)).logs.length, 0);
  assert.equal(mergeDocs(empty, cloud, null).logs.length, 2);
});

test("eau : le plus grand total si les deux côtés ont changé", () => {
  const base = syncBase({ water: { "2026-12-22": 250 } });
  assert.equal(mergeDocs({ water: { "2026-12-22": 500 } }, { water: { "2026-12-22": 750 } }, base).water["2026-12-22"], 750);
  assert.equal(mergeDocs({ water: { "2026-12-22": 100 } }, { water: { "2026-12-22": 250 } }, base).water["2026-12-22"], 100);
});

test("planning Prep semaine fusionné case par case", () => {
  const base = syncBase({ prep: { plan: { "lun-midi": "chili" } } });
  const m = mergeDocs({ prep: { plan: { "lun-midi": "curry" } } } as SyncDoc, { prep: { plan: { "lun-midi": "chili", "mar-midi": "dahl" }, favs: ["dahl"] } }, base);
  assert.deepEqual(m.prep!.plan, { "lun-midi": "curry", "mar-midi": "dahl" });
  assert.deepEqual(m.prep!.favs, ["dahl"]);
});

test("profil actif : jamais un profil qui n'existe plus", () => {
  const p = (id: string) => ({ id });
  const base = syncBase({ profiles: [p("1"), p("2")], activeProfileId: "1" });
  const m = mergeDocs({ profiles: [p("1"), p("2")], activeProfileId: "1" }, { profiles: [p("2")], activeProfileId: "2" }, base);
  assert.equal(m.activeProfileId, "2");
});

test("l'ordre des clés et des lignes ne compte pas (jsonb)", () => {
  assert.equal(fingerprint({ a: 1, b: { c: 2, d: undefined } }), fingerprint({ b: { c: 2 }, a: 1 }));
  assert.ok(sameSync({ logs: [log("a"), log("b")] }, { logs: [log("b"), log("a")] }));
  assert.ok(!sameSync({ logs: [log("a")] }, { logs: [log("a", 120)] }));
});

test("les champs inconnus du cloud (séances muscu) ne sont pas perdus", () => {
  const m = mergeDocs({ logs: [] } as SyncDoc, { logs: [], muscu: { history: [1] } } as SyncDoc, null);
  assert.deepEqual((m as { muscu?: unknown }).muscu, { history: [1] });
});
