import { describe, expect, it } from "vitest";
import { passesBoss, starsForAccuracy, unlocksNext, xpForAnswer } from "./scoring";

describe("xpForAnswer", () => {
  it("yanlış cevap 0 XP", () => {
    expect(xpForAnswer({ correct: false, responseMs: 1000, streakBefore: 10 })).toBe(0);
  });
  it("doğru cevap 10 XP", () => {
    expect(xpForAnswer({ correct: true, responseMs: 5000, streakBefore: 0 })).toBe(10);
  });
  it("3 sn ve altı +5 bonus", () => {
    expect(xpForAnswer({ correct: true, responseMs: 3000, streakBefore: 0 })).toBe(15);
  });
  it("art arda 5. doğruda combo x1.5", () => {
    expect(xpForAnswer({ correct: true, responseMs: 5000, streakBefore: 3 })).toBe(10);
    expect(xpForAnswer({ correct: true, responseMs: 5000, streakBefore: 4 })).toBe(15);
    expect(xpForAnswer({ correct: true, responseMs: 1000, streakBefore: 4 })).toBe(23); // 15 * 1.5 = 22.5
  });
});

describe("yıldızlar", () => {
  it("eşikler %70 / %85 / %95", () => {
    expect(starsForAccuracy(0.69)).toBe(0);
    expect(starsForAccuracy(0.7)).toBe(1);
    expect(starsForAccuracy(0.85)).toBe(2);
    expect(starsForAccuracy(0.95)).toBe(3);
  });
  it("kilit 2 yıldızla açılır", () => {
    expect(unlocksNext(1)).toBe(false);
    expect(unlocksNext(2)).toBe(true);
  });
  it("Boss eşiği %75", () => {
    expect(passesBoss(0.74)).toBe(false);
    expect(passesBoss(0.75)).toBe(true);
  });
});
