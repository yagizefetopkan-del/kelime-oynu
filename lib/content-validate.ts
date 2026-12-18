// Yönetim panelindeki öğe formunun doğrulaması (saf; test edilebilir).

import type { ItemPatch, ItemType } from "@/lib/content";

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  word: "Kelime",
  collocation: "Collocation",
  phrasal_verb: "Phrasal verb",
  preposition: "Edat kalıbı",
  sentence_pattern: "Cümle kalıbı",
  false_friend: "Tuzak (false friend)",
};
export const ITEM_TYPES = Object.keys(ITEM_TYPE_LABELS) as ItemType[];
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;

const MAX_TEXT = 200;
const MAX_DISTRACTORS = 6;

export type ItemFormInput = {
  type?: string;
  term?: string;
  meaningTr?: string;
  pos?: string;
  cefr?: string;
  topic?: string;
  exampleEn?: string;
  exampleTr?: string;
  /** satır başına bir yanlış seçenek */
  distractors?: string;
  explanation?: string;
  approved?: boolean;
};

export type ValidItem = { type: ItemType; term: string; patch: Required<ItemPatch> };

const clean = (s: string | undefined, max = MAX_TEXT) => {
  const v = (s ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
  return v.length ? v.slice(0, max) : null;
};

export function validateItemForm(
  input: ItemFormInput,
): { ok: true; value: ValidItem } | { ok: false; error: string } {
  const type = input.type as ItemType;
  if (!ITEM_TYPES.includes(type)) return { ok: false, error: "Geçersiz öğe türü." };

  let term = clean(input.term, 80);
  if (!term) return { ok: false, error: "İngilizce terim boş olamaz." };
  if (type === "word") {
    term = term.toLowerCase();
    if (!/^[a-z][a-z' -]*$/.test(term)) {
      return { ok: false, error: "Kelime sadece İngilizce harf, boşluk, kesme işareti ve tire içerebilir." };
    }
  }

  const cefr = input.cefr ?? "";
  if (!(CEFR_LEVELS as readonly string[]).includes(cefr)) return { ok: false, error: "Seviye A1–C1 olmalı." };

  const distractors = Array.from(
    new Set(
      (input.distractors ?? "")
        .split(/\r?\n/)
        .map((d) => clean(d))
        .filter((d): d is string => Boolean(d)),
    ),
  );
  if (distractors.length > MAX_DISTRACTORS) {
    return { ok: false, error: `En fazla ${MAX_DISTRACTORS} yanlış seçenek yazılabilir.` };
  }

  const patch: Required<ItemPatch> = {
    meaningTr: clean(input.meaningTr),
    pos: clean(input.pos, 30),
    cefr,
    topic: clean(input.topic, 40),
    exampleEn: clean(input.exampleEn, 300),
    exampleTr: clean(input.exampleTr, 300),
    distractors: distractors.length ? distractors : null,
    explanation: clean(input.explanation, 400),
    approved: Boolean(input.approved),
  };

  const correct = type === "sentence_pattern" ? patch.exampleEn : type === "word" ? null : term;
  if (correct && distractors.some((d) => d.toLowerCase() === correct.toLowerCase())) {
    return { ok: false, error: "Yanlış seçeneklerden biri doğru cevapla aynı." };
  }

  // Onaylı öğe oyunda sorulur: soru üretebilecek kadar bilgi olmalı.
  if (patch.approved) {
    const missing = approvalProblem(type, patch);
    if (missing) return { ok: false, error: `Onaylamak için: ${missing}` };
  }

  return { ok: true, value: { type, term, patch } };
}

/** Öğe oyunda sorulabilir mi? Değilse eksik olanı söyler. */
export function approvalProblem(type: ItemType, p: ItemPatch): string | null {
  if (!p.meaningTr) return "Türkçe anlam gerekli.";
  if (type === "sentence_pattern") {
    if (!p.exampleEn) return "doğru İngilizce örnek cümle gerekli.";
    if ((p.distractors?.length ?? 0) < 2) return "en az 2 yanlış cümle gerekli.";
  }
  if ((type === "collocation" || type === "preposition") && (p.distractors?.length ?? 0) < 2) {
    return "en az 2 yanlış kalıp gerekli.";
  }
  return null;
}
