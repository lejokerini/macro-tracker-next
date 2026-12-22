// Fusion des données entre appareils. Chaque appareil garde l'empreinte de ce qu'il avait en commun
// avec la sauvegarde en ligne à la dernière synchronisation (la « base »). En comparant l'appareil,
// le cloud et la base, on sait ce qui a été ajouté, modifié ou supprimé, et de quel côté : ouvrir
// l'appli sur un vieil appareil ne peut donc plus écraser les données récentes.
// Sans base (première synchronisation), on garde tout ce qui existe d'un côté ou de l'autre.

type Row = { id: string };

export type SyncDoc = {
  profiles?: Row[]; logs?: Row[]; pantry?: Row[]; weights?: Row[]; recipes?: Row[]; offFoods?: Row[];
  favorites?: string[];
  water?: Record<string, number>;
  program?: unknown[];
  activeProfileId?: string; lang?: string; premium?: boolean;
  prep?: PrepSync;
};
/** Prep semaine : planning (case → recette), favoris, courses cochées et préférences. */
export type PrepSync = { plan?: Record<string, string>; favs?: string[]; checked?: string[]; prefs?: unknown };

/** Empreintes par section : { logs: { log_1: "a1b2" }, … }. */
export type SyncBase = Record<string, Record<string, string>>;

const LISTS = ["profiles", "logs", "pantry", "weights", "recipes", "offFoods"] as const;
const SCALARS = ["program", "activeProfileId", "lang", "premium"] as const;
const ONE = "·";

/** JSON à clés triées : la base Supabase (jsonb) ne garde pas l'ordre des clés. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(x => canonical(x ?? null)).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/** Empreinte courte (cyrb53), suffisante pour repérer un changement. */
export function fingerprint(v: unknown): string {
  const s = canonical(v);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

type Section = Map<string, unknown>;

function sections(d: SyncDoc | null | undefined): Record<string, Section> {
  const out: Record<string, Section> = {};
  for (const k of LISTS) out[k] = new Map((d?.[k] ?? []).filter(x => x?.id).map(x => [x.id, x]));
  for (const k of SCALARS) {
    const v = d?.[k];
    out[k] = new Map(v === undefined || (Array.isArray(v) && !v.length) ? [] : [[ONE, v]]);
  }
  out.favorites = new Map((d?.favorites ?? []).map(id => [id, true]));
  out.water = new Map(Object.entries(d?.water ?? {}));
  const p = d?.prep;
  out.prepPlan = new Map(Object.entries(p?.plan ?? {}));
  out.prepFavs = new Map((p?.favs ?? []).map(id => [id, true]));
  out.prepChecked = new Map((p?.checked ?? []).map(id => [id, true]));
  out.prepPrefs = new Map(p?.prefs === undefined ? [] : [[ONE, p.prefs]]);
  return out;
}

export function syncBase(d: SyncDoc): SyncBase {
  const out: SyncBase = {};
  for (const [name, sec] of Object.entries(sections(d))) {
    if (sec.size) out[name] = Object.fromEntries([...sec].map(([k, v]) => [k, fingerprint(v)]));
  }
  return out;
}

export function sameSync(a: SyncDoc, b: SyncDoc): boolean {
  return canonical(syncBase(a)) === canonical(syncBase(b));
}

function mergeSection(name: string, local: Section, remote: Section, base: Record<string, string> | null): Section {
  const out: Section = new Map();
  const keep = (key: string): unknown => {
    const l = local.get(key), r = remote.get(key), inL = local.has(key), inR = remote.has(key);
    const b = base?.[key];
    if (inL && inR) {
      const fl = fingerprint(l), fr = fingerprint(r);
      if (fl === fr || fr === b) return l;
      if (fl === b) return r;
      // Modifié des deux côtés : l'eau garde le plus grand total. Sinon l'appareil en main l'emporte,
      // sauf à la première synchronisation, où le cloud est a priori plus récent.
      if (name === "water") return Math.max(Number(l) || 0, Number(r) || 0);
      return base ? l : r;
    }
    if (inL) return b !== undefined && fingerprint(l) === b ? undefined : l; // supprimé ailleurs, inchangé ici
    return b !== undefined && fingerprint(r) === b ? undefined : r; // supprimé ici, inchangé ailleurs
  };
  // Ordre du cloud d'abord, puis les ajouts de cet appareil : les plus récents restent à la fin.
  for (const key of [...remote.keys(), ...[...local.keys()].filter(k => !remote.has(k))]) {
    const v = keep(key);
    if (v !== undefined) out.set(key, v);
  }
  return out;
}

/** Fusionne l'appareil et le cloud. `base` : empreintes de la dernière synchronisation, ou null. */
export function mergeDocs<T extends SyncDoc>(local: T, remote: SyncDoc, base: SyncBase | null): T {
  const L = sections(local), R = sections(remote);
  const m: Record<string, Section> = {};
  for (const name of Object.keys(L)) m[name] = mergeSection(name, L[name], R[name], base ? base[name] ?? {} : null);
  const out: SyncDoc = { ...remote, ...local };
  for (const k of LISTS) out[k] = [...m[k].values()] as Row[];
  out.program = (m.program.get(ONE) as unknown[]) ?? [];
  out.activeProfileId = m.activeProfileId.get(ONE) as string | undefined;
  if (!out.profiles!.some(p => p.id === out.activeProfileId)) out.activeProfileId = local.activeProfileId === undefined ? undefined : out.profiles![0]?.id;
  out.lang = m.lang.get(ONE) as string | undefined;
  out.premium = m.premium.get(ONE) as boolean | undefined;
  out.favorites = [...m.favorites.keys()];
  out.water = Object.fromEntries(m.water) as Record<string, number>;
  if (local.prep || remote.prep) {
    out.prep = {
      plan: Object.fromEntries(m.prepPlan) as Record<string, string>,
      favs: [...m.prepFavs.keys()], checked: [...m.prepChecked.keys()],
      ...(m.prepPrefs.has(ONE) ? { prefs: m.prepPrefs.get(ONE) } : {}),
    };
  }
  return out as T;
}
