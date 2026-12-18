import { describe, expect, it } from "vitest";
import { getItem, getItems, getLevels } from "@/lib/content";
import { buildPlacementQuestions, placementLevel, placementScores, type PlacementLevelScore } from "./placement";
import { seededRng } from "./random";

const s = (...correct: number[]): PlacementLevelScore[] =>
  (["A1", "A2", "B1", "B2", "C1"] as const).map((cefr, i) => ({ cefr, correct: correct[i] ?? 0, total: 4 }));

describe("seviye testi", () => {
  it("20 soru, her seviyeden 4, kolaydan zora", () => {
    const qs = buildPlacementQuestions(getLevels(), getItem, getItems(), seededRng(7));
    expect(qs).toHaveLength(20);
    const cefrs = qs.map((q) => getItem(q.itemIds[0]!)!.cefr);
    expect(cefrs).toEqual([..."AAAA"].map(() => "A1").concat(
      ["A2", "A2", "A2", "A2", "B1", "B1", "B1", "B1", "B2", "B2", "B2", "B2", "C1", "C1", "C1", "C1"],
    ));
    // Dinle-Yaz yok (ses çalışmayabilir); hepsi çoktan seçmeli
    expect(qs.every((q) => q.public.kind === "choice")).toBe(true);
  });

  it("art arda bilinen seviyelerin bir üstü seçilir", () => {
    expect(placementLevel(s(0, 0, 0, 0, 0))).toBe("A1");
    expect(placementLevel(s(2, 4, 4, 4, 4))).toBe("A1"); // A1 bilinmeden atlanmaz
    expect(placementLevel(s(3, 0, 0, 0, 0))).toBe("A2");
    expect(placementLevel(s(4, 3, 2, 4, 4))).toBe("B1");
    expect(placementLevel(s(4, 4, 4, 4, 4))).toBe("C1");
  });

  it("cevaplar seviyelere göre sayılır", () => {
    const scores = placementScores(
      [
        { itemId: "a", correct: true },
        { itemId: "a", correct: false },
        { itemId: "b", correct: true },
      ],
      (id) => (id === "a" ? "A1" : "B1"),
    );
    expect(scores.find((x) => x.cefr === "A1")).toEqual({ cefr: "A1", correct: 1, total: 2 });
    expect(scores.find((x) => x.cefr === "B1")).toEqual({ cefr: "B1", correct: 1, total: 1 });
  });
});
