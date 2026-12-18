"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getItem } from "@/lib/content";
import { addItem, ensureContent, resetOrDeleteItem, updateItem } from "@/lib/content-store";
import { approvalProblem, validateItemForm } from "@/lib/content-validate";

/** Hata durumunda yazılanlar geri gönderilir (React 19 form gönderiminden sonra alanları sıfırlar). */
export type ItemFormValues = Record<string, string> & { approved?: string };
export type ItemFormState = { error?: string; values?: ItemFormValues };

const FORM_FIELDS = [
  "type",
  "term",
  "meaningTr",
  "pos",
  "cefr",
  "topic",
  "exampleEn",
  "exampleTr",
  "distractors",
  "explanation",
  "approved",
] as const;

// Her işlem sunucuda yönetici çerezini ayrıca kontrol eder (sayfanın gizlenmesine güvenilmez).
async function assertAdmin() {
  if (!(await isAdmin())) throw new Error("Yetkisiz işlem.");
}

const itemUrl = (id: string) => `/admin/content/${encodeURIComponent(id)}`;

export async function saveItemAction(_prev: ItemFormState, formData: FormData): Promise<ItemFormState> {
  await assertAdmin();
  await ensureContent();
  const id = String(formData.get("id") ?? "");
  const existing = id ? getItem(id) : undefined;
  if (id && !existing) return { error: "Öğe bulunamadı." };
  const values: ItemFormValues = {};
  for (const f of FORM_FIELDS) values[f] = String(formData.get(f) ?? "");
  const fail = (error: string): ItemFormState => ({ error, values });

  const result = validateItemForm({
    type: existing?.type ?? String(formData.get("type") ?? ""),
    term: existing?.term ?? String(formData.get("term") ?? ""),
    meaningTr: String(formData.get("meaningTr") ?? ""),
    pos: String(formData.get("pos") ?? ""),
    cefr: String(formData.get("cefr") ?? ""),
    topic: String(formData.get("topic") ?? ""),
    exampleEn: String(formData.get("exampleEn") ?? ""),
    exampleTr: String(formData.get("exampleTr") ?? ""),
    distractors: String(formData.get("distractors") ?? ""),
    explanation: String(formData.get("explanation") ?? ""),
    approved: formData.get("approved") === "on",
  });
  if (!result.ok) return fail(result.error);

  let targetId = id;
  if (existing) {
    await updateItem(id, result.value.patch);
  } else {
    const added = await addItem(result.value);
    if (!added.ok) return fail(added.error);
    targetId = added.id;
  }
  revalidatePath("/admin/content");
  redirect(`${itemUrl(targetId)}?kaydedildi=1`);
}

/** Listeden hızlı onay / onay kaldırma */
export async function toggleApprovedAction(formData: FormData): Promise<void> {
  await assertAdmin();
  await ensureContent();
  const item = getItem(String(formData.get("id") ?? ""));
  if (!item) return;
  const approve = !item.approved;
  // Eksik bilgili öğe onaylanamaz; düzenleme sayfasında eksik söylenir.
  if (approve && approvalProblem(item.type, item)) redirect(`${itemUrl(item.id)}?eksik=1`);
  await updateItem(item.id, { approved: approve });
  revalidatePath("/admin/content");
}

export async function resetItemAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const id = String(formData.get("id") ?? "");
  await resetOrDeleteItem(id);
  revalidatePath("/admin/content");
  redirect(formData.get("deleted") === "1" ? "/admin/content?silindi=1" : `${itemUrl(id)}?sifirlandi=1`);
}
