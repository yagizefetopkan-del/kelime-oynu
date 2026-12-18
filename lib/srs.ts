// Leitner aralıklı tekrar sistemi — saf fonksiyonlar (veritabanına dokunmaz).
// Kutu 1: her gün · 2: 2 günde bir · 3: 4 günde bir · 4: 8 günde bir · 5: 16 günde bir
// Doğru cevap -> bir üst kutu (en fazla 5); yanlış cevap -> Kutu 1.

export const MIN_BOX = 1;
export const MAX_BOX = 5;
export const BOX_INTERVAL_DAYS: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };

const DAY_MS = 24 * 60 * 60 * 1000;

function clampBox(box: number): number {
  return Math.min(MAX_BOX, Math.max(MIN_BOX, Math.trunc(box)));
}

export function nextBox(box: number, correct: boolean): number {
  return correct ? clampBox(clampBox(box) + 1) : MIN_BOX;
}

export function intervalDays(box: number): number {
  return BOX_INTERVAL_DAYS[clampBox(box)]!;
}

export function nextReviewAt(box: number, now: Date = new Date()): Date {
  return new Date(now.getTime() + intervalDays(box) * DAY_MS);
}

export type ProgressState = {
  box: number;
  correctCount: number;
  wrongCount: number;
};

export type ReviewResult = ProgressState & {
  nextReviewAt: Date;
  lastSeenAt: Date;
  /** 5. kutuda doğru bilinen öğe "öğrenildi" sayılır. */
  learned: boolean;
};

/** Bir cevabın ardından öğenin yeni SRS durumunu hesaplar. */
export function applyAnswer(
  state: ProgressState | null,
  correct: boolean,
  now: Date = new Date(),
): ReviewResult {
  const current = state ?? { box: MIN_BOX, correctCount: 0, wrongCount: 0 };
  const wasInLastBox = clampBox(current.box) === MAX_BOX;
  const box = nextBox(current.box, correct);
  return {
    box,
    correctCount: current.correctCount + (correct ? 1 : 0),
    wrongCount: current.wrongCount + (correct ? 0 : 1),
    nextReviewAt: nextReviewAt(box, now),
    lastSeenAt: now,
    learned: correct && wasInLastBox,
  };
}

export function isDue(nextReview: Date, now: Date = new Date()): boolean {
  return nextReview.getTime() <= now.getTime();
}
