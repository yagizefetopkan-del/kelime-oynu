import { describe, expect, it } from "vitest";
import { boxCounts, dueCount, dueItemIds, isDueToday, learnedCount, nextReviewDay, type ProgressLike } from "./review";

const p = (box: number, nextReviewAt: string): ProgressLike => ({
  box,
  correctCount: 0,
  wrongCount: 0,
  nextReviewAt,
  lastSeenAt: "2026-01-01T00:00:00Z",
});

// 15 Mart 2026 12:00 Türkiye saati (UTC+3)
const now = new Date("2026-03-15T09:00:00Z");

describe("review", () => {
  it("bugünün herhangi bir saatine kurulu tekrar bugün sayılır", () => {
    expect(isDueToday(p(1, "2026-03-15T20:00:00Z"), now)).toBe(true); // 23:00 TR
    expect(isDueToday(p(1, "2026-03-15T21:30:00Z"), now)).toBe(false); // ertesi gün 00:30 TR
    expect(isDueToday(p(1, "2026-03-10T00:00:00Z"), now)).toBe(true);
  });

  it("önce düşük kutu, sonra en eski tarih; limit uygulanır", () => {
    const progress = {
      a: p(3, "2026-03-14T00:00:00Z"),
      b: p(1, "2026-03-15T00:00:00Z"),
      c: p(1, "2026-03-13T00:00:00Z"),
      d: p(2, "2026-03-20T00:00:00Z"), // gelecekte
    };
    expect(dueItemIds(progress, now)).toEqual(["c", "b", "a"]);
    expect(dueItemIds(progress, now, 2)).toEqual(["c", "b"]);
    expect(dueCount(progress, now)).toBe(3);
  });

  it("sonraki tekrar günü ve sayısı", () => {
    const progress = {
      a: p(2, "2026-03-17T08:00:00Z"),
      b: p(2, "2026-03-17T15:00:00Z"),
      c: p(3, "2026-03-19T08:00:00Z"),
    };
    expect(nextReviewDay(progress, now)).toEqual({ day: "2026-03-17", count: 2 });
    expect(nextReviewDay({}, now)).toBeNull();
  });

  it("kutu dağılımı ve öğrenilenler", () => {
    const progress = { a: p(1, ""), b: p(4, ""), c: p(5, ""), d: p(5, "") };
    expect(boxCounts(progress)).toEqual([1, 0, 0, 1, 2]);
    expect(learnedCount(progress)).toBe(3);
  });
});
