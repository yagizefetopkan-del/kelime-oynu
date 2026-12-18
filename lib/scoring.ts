// Puanlama kuralları — saf fonksiyonlar. Aşama 2'de Server Action içinde
// (sunucuda) kullanılacak; istemci asla XP hesaplamaz.

export const BASE_XP = 10;
export const FAST_BONUS_XP = 5;
export const FAST_ANSWER_MS = 3000;
export const COMBO_STREAK = 5;
export const COMBO_MULTIPLIER = 1.5;

/**
 * Tek cevabın XP'si.
 * @param streakBefore bu cevaptan ÖNCE art arda kaç doğru vardı
 */
export function xpForAnswer({
  correct,
  responseMs,
  streakBefore,
}: {
  correct: boolean;
  responseMs: number;
  streakBefore: number;
}): number {
  if (!correct) return 0;
  const fast = responseMs >= 0 && responseMs <= FAST_ANSWER_MS;
  const base = BASE_XP + (fast ? FAST_BONUS_XP : 0);
  const streakNow = streakBefore + 1;
  const multiplier = streakNow >= COMBO_STREAK ? COMBO_MULTIPLIER : 1;
  return Math.round(base * multiplier);
}

/** Doğruluk oranına göre yıldız: %70 -> 1★, %85 -> 2★, %95 -> 3★ */
export function starsForAccuracy(accuracy: number): 0 | 1 | 2 | 3 {
  if (accuracy >= 0.95) return 3;
  if (accuracy >= 0.85) return 2;
  if (accuracy >= 0.7) return 1;
  return 0;
}

/** Sonraki bölümün kilidi en az 2 yıldızla açılır. */
export function unlocksNext(stars: number): boolean {
  return stars >= 2;
}

export const BOSS_QUESTION_COUNT = 30;
export const BOSS_PASS_ACCURACY = 0.75;

export function passesBoss(accuracy: number): boolean {
  return accuracy >= BOSS_PASS_ACCURACY;
}
