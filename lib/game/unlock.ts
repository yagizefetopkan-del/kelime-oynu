// Bölüm kilidi: kaldırıldı. Her dünyanın tüm bölümleri ve Boss sınavı her zaman açık;
// istenen bölümden başlanabilir. Yıldız ve "geçti" bilgisi yine kaydedilir.

import type { Level } from "@/lib/content";

export type LevelResult = {
  stars: number;
  bestAccuracy: number;
  plays: number;
  passed: boolean;
  lastPlayedAt: string;
};

export type LevelResults = Record<string, LevelResult>;

/** Bölüm bu dünyada var mı (kilit yok; var olan her bölüm açık). */
export function isLevelUnlocked(
  level: Level,
  worldLevels: Level[],
  _results?: LevelResults,
  _worldOpen?: boolean,
): boolean {
  return worldLevels.some((l) => l.id === level.id);
}

/** Bu bölümden sonraki bölüm (yoksa Boss, o da yoksa null). */
export function nextLevel(level: Level, worldLevels: Level[]): Level | null {
  const sorted = [...worldLevels].sort((a, b) => a.lessonOrder - b.lessonOrder);
  const i = sorted.findIndex((l) => l.id === level.id);
  return i >= 0 ? (sorted[i + 1] ?? null) : null;
}
