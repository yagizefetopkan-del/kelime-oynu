// Seviye belirleme testi — saf fonksiyonlar.
// 20 soru: her dünyadan (A1→C1) 4 kelime, kolaydan zora. Bir seviyede 4'te en az 3
// doğru = o seviye biliniyor. Art arda bilinen seviyelerin bir üstü oyuncunun
// başlangıç dünyası olur (hepsi biliniyorsa C1). Seviye asla düşürülmez.

import type { Item, Level } from "@/lib/content";
import { WORLDS, type Cefr } from "@/lib/worlds";
import { questionForItem, type ServerQuestion, type WordMode } from "./questions";
import { sample, type Rng } from "./random";

export const PLACEMENT_ID = "placement";
export const PLACEMENT_PER_LEVEL = 4;
export const PLACEMENT_PASS = 3;

export type PlacementLevelScore = { cefr: Cefr; correct: number; total: number };

export function buildPlacementQuestions(
  levels: Level[],
  getItem: (id: string) => Item | undefined,
  pool: Item[],
  rng: Rng,
): ServerQuestion[] {
  const modes: WordMode[] = ["mc_en_tr", "cloze", "mc_tr_en", "mc_en_tr"];
  return WORLDS.flatMap((world) => {
    const ids = new Set(levels.filter((l) => l.cefr === world.cefr && !l.isBoss).flatMap((l) => l.itemIds));
    const words = [...ids]
      .map((id) => getItem(id))
      .filter((i): i is Item => Boolean(i && i.type === "word" && i.approved && i.meaningTr && i.cefr === world.cefr));
    return sample(words, PLACEMENT_PER_LEVEL, rng).map((item, i) =>
      questionForItem(item, pool, rng, modes[i % modes.length]),
    );
  });
}

/** Seviye bazında doğru sayıları (soru sırası A1→C1). */
export function placementScores(
  results: { itemId: string; correct: boolean }[],
  cefrOf: (itemId: string) => string | undefined,
): PlacementLevelScore[] {
  return WORLDS.map((w) => {
    const mine = results.filter((r) => cefrOf(r.itemId) === w.cefr);
    return { cefr: w.cefr, correct: mine.filter((r) => r.correct).length, total: mine.length };
  });
}

export function placementLevel(scores: PlacementLevelScore[]): Cefr {
  let mastered = 0;
  for (const s of scores) {
    if (s.total > 0 && s.correct >= Math.min(PLACEMENT_PASS, s.total)) mastered += 1;
    else break;
  }
  return WORLDS[Math.min(mastered, WORLDS.length - 1)]!.cefr;
}
