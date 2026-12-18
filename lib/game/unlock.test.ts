import { describe, expect, it } from "vitest";
import { getLevel, getLevelsByCefr } from "@/lib/content";
import { isWorldOpen } from "@/lib/worlds";
import { isLevelUnlocked, nextLevel } from "./unlock";

const world = getLevelsByCefr("A1");

describe("kilitler (kaldırıldı)", () => {
  it("tüm bölümler ve Boss hiç oynanmadan açık", () => {
    for (const l of world) expect(isLevelUnlocked(l, world, {})).toBe(true);
  });

  it("tüm dünyalar A1 oyuncusuna da açık", () => {
    for (const c of ["A1", "A2", "B1", "B2", "C1"]) expect(isWorldOpen(c, "A1")).toBe(true);
    const c1 = getLevelsByCefr("C1");
    expect(isLevelUnlocked(c1[0]!, c1, {}, isWorldOpen("C1", "A1"))).toBe(true);
  });

  it("başka dünyanın bölümü bu dünyada sayılmaz", () => {
    expect(isLevelUnlocked(getLevel("B1-1")!, world, {})).toBe(false);
  });

  it("sonraki bölüm sırası korunur", () => {
    expect(nextLevel(getLevel("A1-1")!, world)?.id).toBe("A1-2");
  });
});
