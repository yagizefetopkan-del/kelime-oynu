import { describe, expect, it } from "vitest";
import { applyAnswer, intervalDays, isDue, nextBox, nextReviewAt } from "./srs";

const NOW = new Date("2026-12-17T10:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("nextBox", () => {
  it("doğru cevapta bir üst kutuya çıkar", () => {
    expect(nextBox(1, true)).toBe(2);
    expect(nextBox(4, true)).toBe(5);
  });
  it("5. kutuda kalır", () => {
    expect(nextBox(5, true)).toBe(5);
  });
  it("yanlış cevapta 1. kutuya döner", () => {
    expect(nextBox(5, false)).toBe(1);
    expect(nextBox(1, false)).toBe(1);
  });
  it("geçersiz kutuları sınırlar", () => {
    expect(nextBox(0, true)).toBe(2);
    expect(nextBox(9, true)).toBe(5);
  });
});

describe("aralıklar", () => {
  it("1/2/4/8/16 gün", () => {
    expect([1, 2, 3, 4, 5].map(intervalDays)).toEqual([1, 2, 4, 8, 16]);
  });
  it("next_review_at = now + aralık", () => {
    expect(nextReviewAt(3, NOW).getTime()).toBe(NOW.getTime() + 4 * DAY);
  });
});

describe("applyAnswer", () => {
  it("ilk kez doğru bilinen öğe 2. kutuya gider, 2 gün sonra sorulur", () => {
    const r = applyAnswer(null, true, NOW);
    expect(r.box).toBe(2);
    expect(r.correctCount).toBe(1);
    expect(r.wrongCount).toBe(0);
    expect(r.nextReviewAt.getTime()).toBe(NOW.getTime() + 2 * DAY);
    expect(r.learned).toBe(false);
  });
  it("yanlışta sayaç artar ve ertesi gün sorulur", () => {
    const r = applyAnswer({ box: 4, correctCount: 3, wrongCount: 0 }, false, NOW);
    expect(r.box).toBe(1);
    expect(r.wrongCount).toBe(1);
    expect(r.nextReviewAt.getTime()).toBe(NOW.getTime() + DAY);
  });
  it("5. kutuda doğru bilinen öğe öğrenildi sayılır", () => {
    const r = applyAnswer({ box: 5, correctCount: 4, wrongCount: 0 }, true, NOW);
    expect(r.learned).toBe(true);
    expect(r.box).toBe(5);
  });
});

describe("isDue", () => {
  it("zamanı gelmiş öğeyi işaretler", () => {
    expect(isDue(new Date(NOW.getTime() - 1), NOW)).toBe(true);
    expect(isDue(new Date(NOW.getTime() + 1), NOW)).toBe(false);
  });
});
