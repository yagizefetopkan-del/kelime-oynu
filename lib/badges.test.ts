import { describe, expect, it } from "vitest";
import { badgeStatuses, newlyEarned, type PlayerStats } from "./badges";

const zero: PlayerStats = {
  xp: 0,
  bestStreak: 0,
  sessions: 0,
  perfectSessions: 0,
  reviewSessions: 0,
  learnedItems: 0,
  bossesPassed: 0,
};

describe("badges", () => {
  it("yeni oyuncuda hiç rozet yok", () => {
    expect(badgeStatuses(zero).some((b) => b.earned)).toBe(false);
  });

  it("ilk kusursuz bölüm iki rozet kazandırır", () => {
    const after = { ...zero, sessions: 1, perfectSessions: 1, xp: 300, bestStreak: 1 };
    expect(newlyEarned(zero, after).map((b) => b.id)).toEqual(["ilk-adim", "kusursuz"]);
  });

  it("zaten kazanılmış rozet tekrar bildirilmez; ilerleme hedefte kesilir", () => {
    const before = { ...zero, xp: 600 };
    const after = { ...zero, xp: 700 };
    expect(newlyEarned(before, after)).toEqual([]);
    const xp500 = badgeStatuses(after).find((b) => b.id === "xp-500")!;
    expect(xp500).toMatchObject({ earned: true, current: 500 });
  });
});
