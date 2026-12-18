import { describe, expect, it } from "vitest";
import { getItem, getItems, getLevels } from "./content";
import { huntData } from "./hunt/words";

describe("içerik", () => {
  it("öğe kimlikleri benzersiz", () => {
    const ids = getItems().map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("A1'de 10 bölüm + Boss var", () => {
    const a1 = getLevels().filter((l) => l.cefr === "A1");
    expect(a1.filter((l) => !l.isBoss)).toHaveLength(10);
    expect(a1.filter((l) => l.isBoss)).toHaveLength(1);
  });

  it("her bölümde 10-18 öğe var ve hepsi gerçekten mevcut", () => {
    for (const level of getLevels().filter((l) => !l.isBoss)) {
      expect(level.itemIds.length, level.id).toBeGreaterThanOrEqual(10);
      expect(level.itemIds.length, level.id).toBeLessThanOrEqual(18);
      for (const id of level.itemIds) expect(getItem(id), id).toBeDefined();
    }
  });

  it("A2–C1 dünyalarında 5'er bölüm + Boss var; bölüm kelimeleri o seviyede", () => {
    for (const cefr of ["A2", "B1", "B2", "C1"]) {
      const levels = getLevels().filter((l) => l.cefr === cefr);
      expect(levels.filter((l) => !l.isBoss), cefr).toHaveLength(5);
      expect(levels.filter((l) => l.isBoss), cefr).toHaveLength(1);
      for (const l of levels.filter((x) => !x.isBoss)) {
        for (const id of l.itemIds.filter((i) => i.startsWith("word:"))) {
          // Başka bir dünyada zaten olan kelime tekrar yazılmamalı
          expect(getItem(id)!.cefr, `${l.id} ${id}`).toBe(cefr);
        }
      }
    }
  });

  it("tüm konusuz kalıplar bir bölüme yerleşti", () => {
    const inLessons = new Set(getLevels().filter((l) => !l.isBoss).flatMap((l) => l.itemIds));
    for (const item of getItems().filter((i) => i.type !== "word" && i.source !== "admin" && i.source !== "hunt")) {
      expect(inLessons.has(item.id), item.id).toBe(true);
    }
  });

  it("A1 kalıpları konularına göre bölümlere eklendi", () => {
    const routine = getLevels().find((l) => l.topic === "daily-routine")!;
    expect(routine.itemIds).toContain("collocation:do homework");
    expect(routine.itemIds).toContain("preposition:listen to");
  });

  it("Kelime Avı öğeleri içerikte, bölümlere girmiyor; ortak kelimeler aynı öğe", () => {
    const hunt = getItems().filter((i) => i.source === "hunt");
    expect(hunt.length).toBeGreaterThan(3000);
    const inLevels = new Set(getLevels().flatMap((l) => l.itemIds));
    for (const i of hunt) expect(inLevels.has(i.id), i.id).toBe(false);
    // Hem ana oyunda hem Kelime Avı listelerinde olan kelimeler tek öğe: ana oyunun öğesi
    const huntIds = new Set(huntData().rows.map((r) => r[9]));
    const shared = getItems().filter((i) => i.source !== "hunt" && huntIds.has(i.id));
    expect(shared.length).toBeGreaterThan(100);
  });

  it("onaylı her öğenin Türkçe karşılığı var", () => {
    for (const item of getItems().filter((i) => i.approved)) {
      expect(item.meaningTr, item.id).toBeTruthy();
    }
  });
});
