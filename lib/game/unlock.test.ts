import { describe, expect, it } from "vitest";
import { getLevel, getLevelsByCefr } from "@/lib/content";
import { isWorldOpen } from "@/lib/worlds";
import { isLevelUnlocked, nextLevel, type LevelResults } from "./unlock";

const world = getLevelsByCefr("A1");
const r = (stars: number) => ({ stars, bestAccuracy: 0, plays: 1, passed: stars >= 2, lastPlayedAt: "" });

describe("kilitler", () => {
  it("ilk bölüm açık, ikincisi kilitli", () => {
    expect(isLevelUnlocked(getLevel("A1-1")!, world, {})).toBe(true);
    expect(isLevelUnlocked(getLevel("A1-2")!, world, {})).toBe(false);
  });

  it("1 yıldız yetmez, 2 yıldız açar", () => {
    expect(isLevelUnlocked(getLevel("A1-2")!, world, { "A1-1": r(1) })).toBe(false);
    expect(isLevelUnlocked(getLevel("A1-2")!, world, { "A1-1": r(2) })).toBe(true);
  });

  it("Boss tüm bölümler 2 yıldızla bitince açılır", () => {
    const all: LevelResults = {};
    for (let i = 1; i <= 10; i++) all[`A1-${i}`] = r(2);
    expect(isLevelUnlocked(getLevel("A1-boss")!, world, all)).toBe(true);
    all["A1-7"] = r(1);
    expect(isLevelUnlocked(getLevel("A1-boss")!, world, all)).toBe(false);
  });

  it("kapalı dünyada ilk bölüm bile kilitli; seviye yetince açılır", () => {
    const b1 = getLevelsByCefr("B1");
    expect(isWorldOpen("B1", "A1")).toBe(false);
    expect(isWorldOpen("B1", "B1")).toBe(true);
    expect(isWorldOpen("A1", "C1")).toBe(true);
    expect(isLevelUnlocked(getLevel("B1-1")!, b1, {}, isWorldOpen("B1", "A2"))).toBe(false);
    expect(isLevelUnlocked(getLevel("B1-1")!, b1, {}, isWorldOpen("B1", "B2"))).toBe(true);
  });

  it("sonraki bölüm sırası", () => {
    expect(nextLevel(getLevel("A1-1")!, world)?.id).toBe("A1-2");
    expect(nextLevel(getLevel("A1-10")!, world)?.id).toBe("A1-boss");
    expect(nextLevel(getLevel("A1-boss")!, world)).toBeNull();
  });
});
