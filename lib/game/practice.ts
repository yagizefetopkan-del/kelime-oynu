// Serbest Çalışma — saf fonksiyonlar.
// Kilit yok: A1'den C1'e TÜM onaylı kelimelerden karışık soru. Oyuncu etkinlik
// türünü (sadece şıklı, sadece harf dizme...) ve isterse seviyeyi kendisi seçer.

import type { Item } from "@/lib/content";
import { WORLDS } from "@/lib/worlds";
import { fitsMode, questionForItem, type ServerQuestion, type WordMode } from "./questions";
import { sample, type Rng } from "./random";

export const PRACTICE_PREFIX = "practice";
export const PRACTICE_COUNT = 20;

export type PracticeMode = WordMode | "mixed";
export type PracticeLevel = "all" | (typeof WORLDS)[number]["cefr"];

export const PRACTICE_MODES: { id: PracticeMode; emoji: string; title: string; text: string }[] = [
  { id: "mc_en_tr", emoji: "🔤", title: "Şıklı: Türkçesi hangisi?", text: "İngilizce kelimeyi gör, 4 Türkçe şıktan doğrusunu seç." },
  { id: "mc_tr_en", emoji: "🔄", title: "Şıklı: İngilizcesi hangisi?", text: "Türkçe anlamı gör, 4 İngilizce şıktan doğrusunu seç." },
  { id: "cloze", emoji: "📝", title: "Şıklı: Boşluk Doldur", text: "Cümledeki boşluğa uyan kelimeyi 4 şıktan seç." },
  { id: "scramble", emoji: "🧩", title: "Harf Birleştirme", text: "Karışık harfleri doğru sıraya koyup kelimeyi oluştur." },
  { id: "listen", emoji: "🎧", title: "Dinle-Yaz", text: "Kelimeyi dinle ve yaz." },
  { id: "mixed", emoji: "🎲", title: "Karışık", text: "Hepsinden biraz: şıklı, harf birleştirme, boşluk doldurma, dinle-yaz." },
];

export const PRACTICE_LEVELS: PracticeLevel[] = ["all", ...WORLDS.map((w) => w.cefr)];

export const practiceLevelLabel = (l: PracticeLevel) => (l === "all" ? "A1–C1 hepsi" : l);

export function practiceId(mode: PracticeMode, level: PracticeLevel): string {
  return `${PRACTICE_PREFIX}:${mode}:${level}`;
}

export function parsePracticeId(id: string): { mode: PracticeMode; level: PracticeLevel } | null {
  const [prefix, mode, level] = id.split(":");
  if (prefix !== PRACTICE_PREFIX) return null;
  if (!PRACTICE_MODES.some((m) => m.id === mode)) return null;
  if (!PRACTICE_LEVELS.includes(level as PracticeLevel)) return null;
  return { mode: mode as PracticeMode, level: level as PracticeLevel };
}

/** Bu etkinlik ve seviye için sorulabilecek kelimeler. */
export function practiceCandidates(pool: Item[], mode: PracticeMode, level: PracticeLevel): Item[] {
  const cefrs = new Set<string>(WORLDS.map((w) => w.cefr));
  return pool.filter(
    (i) =>
      i.type === "word" &&
      i.approved &&
      Boolean(i.meaningTr) &&
      cefrs.has(i.cefr) &&
      (level === "all" || i.cefr === level) &&
      (mode === "mixed" || fitsMode(i, mode)),
  );
}

export function buildPracticeQuestions(
  pool: Item[],
  mode: PracticeMode,
  level: PracticeLevel,
  rng: Rng,
  count = PRACTICE_COUNT,
): ServerQuestion[] {
  const items = sample(practiceCandidates(pool, mode, level), count, rng);
  if (mode !== "mixed") return items.map((item) => questionForItem(item, pool, rng, mode));

  // Karışık: sıradaki moddan başlayıp kelimeye uyan ilk modu seç
  const modes: WordMode[] = ["mc_en_tr", "scramble", "cloze", "mc_tr_en", "listen"];
  return items.map((item, i) => {
    const m = modes.map((_, k) => modes[(i + k) % modes.length]!).find((x) => fitsMode(item, x)) ?? "mc_en_tr";
    return questionForItem(item, pool, rng, m);
  });
}
