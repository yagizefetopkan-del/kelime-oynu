// Günlük tekrar (SRS) — saf fonksiyonlar.
// Bir öğe, tekrar tarihi BUGÜN (Türkiye saatiyle) veya daha önceyse tekrar edilir.

export const REVIEW_ID = "review";
export const REVIEW_LIMIT = 20;

export type ProgressLike = {
  box: number;
  correctCount: number;
  wrongCount: number;
  nextReviewAt: string;
  lastSeenAt: string;
};

/** Türkiye saatine göre gün (YYYY-MM-DD). */
export function dayInTr(date: Date | string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(date));
}

export function isDueToday(p: ProgressLike, now: Date = new Date()): boolean {
  return dayInTr(p.nextReviewAt) <= dayInTr(now);
}

/**
 * Bugün tekrar edilecek öğeler: önce düşük kutular (en zayıf kelimeler),
 * sonra en çok geciken. En fazla `limit` tane.
 */
export function dueItemIds(
  progress: Record<string, ProgressLike>,
  now: Date = new Date(),
  limit = REVIEW_LIMIT,
): string[] {
  return Object.entries(progress)
    .filter(([, p]) => isDueToday(p, now))
    .sort(([, a], [, b]) => a.box - b.box || a.nextReviewAt.localeCompare(b.nextReviewAt))
    .slice(0, limit)
    .map(([id]) => id);
}

export function dueCount(progress: Record<string, ProgressLike>, now: Date = new Date()): number {
  return Object.values(progress).filter((p) => isDueToday(p, now)).length;
}

/** Bugün tekrar yoksa, bir sonraki tekrarın günü (YYYY-MM-DD) ve o gün kaç öğe. */
export function nextReviewDay(
  progress: Record<string, ProgressLike>,
  now: Date = new Date(),
): { day: string; count: number } | null {
  const today = dayInTr(now);
  const days = Object.values(progress)
    .map((p) => dayInTr(p.nextReviewAt))
    .filter((d) => d > today)
    .sort();
  const day = days[0];
  if (!day) return null;
  return { day, count: days.filter((d) => d === day).length };
}

/** Leitner kutularındaki öğe sayıları (1..5). */
export function boxCounts(progress: Record<string, ProgressLike>): number[] {
  const counts = [0, 0, 0, 0, 0];
  for (const p of Object.values(progress)) {
    const i = Math.min(5, Math.max(1, p.box)) - 1;
    counts[i] = (counts[i] ?? 0) + 1;
  }
  return counts;
}

/** 4. kutuya ulaşan (8+ gün aralıkla doğru bilinen) öğeler "öğrenildi" sayılır. */
export const LEARNED_BOX = 4;
export function learnedCount(progress: Record<string, ProgressLike>): number {
  return Object.values(progress).filter((p) => p.box >= LEARNED_BOX).length;
}
