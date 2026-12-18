// Bölüm kilidi kuralları — saf fonksiyonlar.
//  - Dünya kapalıysa (oyuncunun seviyesi henüz oraya ulaşmadıysa) hiçbir bölümü açık değil
//  - Açık dünyanın ilk bölümü her zaman açık
//  - Sonraki bölüm, önceki bölüm en az 2 yıldızla bitince açılır
//  - Boss, dünyadaki tüm bölümler en az 2 yıldızla bitince açılır

import type { Level } from "@/lib/content";
import { unlocksNext } from "@/lib/scoring";

export type LevelResult = {
  stars: number;
  bestAccuracy: number;
  plays: number;
  passed: boolean;
  lastPlayedAt: string;
};

export type LevelResults = Record<string, LevelResult>;

export function isLevelUnlocked(
  level: Level,
  worldLevels: Level[],
  results: LevelResults,
  /** Dünyanın kendisi açık mı (bkz. lib/worlds.ts isWorldOpen) */
  worldOpen = true,
): boolean {
  if (!worldOpen) return false;
  const lessons = worldLevels.filter((l) => !l.isBoss).sort((a, b) => a.lessonOrder - b.lessonOrder);
  if (level.isBoss) {
    return lessons.length > 0 && lessons.every((l) => unlocksNext(results[l.id]?.stars ?? 0));
  }
  const index = lessons.findIndex((l) => l.id === level.id);
  if (index <= 0) return true;
  return unlocksNext(results[lessons[index - 1]!.id]?.stars ?? 0);
}

/** Bu bölümden sonraki bölüm (yoksa Boss, o da yoksa null). */
export function nextLevel(level: Level, worldLevels: Level[]): Level | null {
  const sorted = [...worldLevels].sort((a, b) => a.lessonOrder - b.lessonOrder);
  const i = sorted.findIndex((l) => l.id === level.id);
  return i >= 0 ? (sorted[i + 1] ?? null) : null;
}
