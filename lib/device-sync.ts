// Synchronisation depuis une page qui n'a pas l'état de l'appli en mémoire (Prep semaine) : la
// sauvegarde de l'appareil sert de référence. /app a son équivalent dans MacroTrackerApp.
import type { SupabaseClient } from "@supabase/supabase-js";
import { readBase, readLocalPrep, readSaved, STORAGE_KEY, SYNC_BASE_KEY, writeJson, writeLocalPrep } from "./app-storage.ts";
import type { SyncDoc } from "./cloud-merge.ts";
import { hasContent, syncCloud } from "./cloud-sync.ts";
import { readLocalMuscu, writeLocalMuscu } from "./muscu-sync.ts";

export type DeviceSync = "saved" | "off" | "other-account" | "error";

export async function syncDevice(supabase: SupabaseClient, userId: string, storage: Storage): Promise<DeviceSync> {
  if (storage.getItem(`${STORAGE_KEY}:autoSync`) === "false") return "off";
  if (storage.getItem(STORAGE_KEY) && !readSaved(storage)) return "error"; // illisible : /app s'en occupe
  const read = (): SyncDoc => ({ ...readSaved(storage), prep: readLocalPrep(storage) });
  // Sans sauvegarde sur l'appareil, les empreintes ne valent rien : tout passerait pour supprimé.
  const stored = storage.getItem(STORAGE_KEY) ? readBase(storage) : null;
  if (stored && stored.user !== userId && hasContent(read())) return "other-account";
  let written = true;
  const result = await syncCloud(supabase, userId, stored?.user === userId ? stored.base : null, {
    read,
    apply: (_remote, _base, merged) => {
      const { prep, ...rest } = merged;
      written = writeJson(storage, STORAGE_KEY, rest);
      writeLocalPrep(storage, prep);
    },
    readMuscu: () => readLocalMuscu(storage),
    writeMuscu: d => writeLocalMuscu(storage, d),
  });
  if (!result.ok || !written) return "error";
  writeJson(storage, SYNC_BASE_KEY, { user: userId, base: result.base });
  return "saved";
}
