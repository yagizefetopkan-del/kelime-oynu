import "server-only";

// Yönetim panelindeki içerik değişikliklerinin saklandığı yer (Redis / yerel dosya).

import {
  applyContentEdits,
  EDITABLE_FIELDS,
  EMPTY_EDITS,
  getBaseItem,
  getItem,
  makeNewItem,
  type ContentEdits,
  type Item,
  type ItemPatch,
} from "@/lib/content";
import type { ValidItem } from "@/lib/content-validate";
import { getStore } from "@/lib/store";

const KEY = "content:edits";

export async function getContentEdits(): Promise<ContentEdits> {
  return (await getStore().get<ContentEdits>(KEY)) ?? EMPTY_EDITS;
}

/** Sayfa ve oyun işlemlerinin başında çağrılır: panel değişiklikleri içeriğe uygulanır. */
export async function ensureContent(): Promise<void> {
  applyContentEdits(await getContentEdits());
}

async function save(edits: ContentEdits): Promise<void> {
  edits.version = Math.max(Date.now(), edits.version + 1);
  await getStore().set(KEY, edits);
  applyContentEdits(edits);
}

export function isAddedItem(edits: ContentEdits, id: string): boolean {
  return edits.added.some((a) => a.id === id);
}

/** Yeni öğe ekler; aynı kimlikte öğe varsa hata döner. */
export async function addItem(value: ValidItem): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await ensureContent();
  const item = makeNewItem({ type: value.type, term: value.term, ...value.patch });
  if (getItem(item.id)) return { ok: false, error: `"${value.term}" zaten var.` };
  const edits = await getContentEdits();
  edits.added.push({ ...item, createdAt: new Date().toISOString() });
  await save(edits);
  return { ok: true, id: item.id };
}

/** Öğeyi günceller. JSON'dan gelen öğelerde sadece farklı alanlar saklanır. */
export async function updateItem(id: string, patch: ItemPatch): Promise<void> {
  const edits = await getContentEdits();
  const added = edits.added.find((a) => a.id === id);
  if (added) {
    Object.assign(added, patch);
  } else {
    const base = getBaseItem(id);
    if (!base) throw new Error("Öğe bulunamadı.");
    const merged: ItemPatch & { updatedAt: string } = { ...edits.patches[id], ...patch, updatedAt: "" };
    // Varsayılanla aynı olan alanları at
    const diff: ItemPatch = {};
    for (const f of EDITABLE_FIELDS) {
      if (f in merged && JSON.stringify(merged[f]) !== JSON.stringify(base[f])) {
        (diff as Record<string, unknown>)[f] = merged[f];
      }
    }
    if (Object.keys(diff).length) edits.patches[id] = { ...diff, updatedAt: new Date().toISOString() };
    else delete edits.patches[id];
  }
  await save(edits);
}

/** JSON öğesindeki düzeltmeleri geri alır ya da panelden eklenen öğeyi siler. */
export async function resetOrDeleteItem(id: string): Promise<void> {
  const edits = await getContentEdits();
  edits.added = edits.added.filter((a) => a.id !== id);
  delete edits.patches[id];
  await save(edits);
}

export type { Item };
