import { describe, expect, it } from "vitest";
import { getItem, getItems } from "@/lib/content";
import {
  buildPracticeQuestions,
  parsePracticeId,
  practiceCandidates,
  practiceId,
  PRACTICE_COUNT,
} from "./practice";
import { seededRng } from "./random";

const pool = getItems();

describe("serbest çalışma", () => {
  it("kimlik kodlanır ve çözülür; bozuk kimlik reddedilir", () => {
    expect(parsePracticeId(practiceId("scramble", "B2"))).toEqual({ mode: "scramble", level: "B2" });
    expect(parsePracticeId("practice:hack:all")).toBeNull();
    expect(parsePracticeId("practice:mc_en_tr:Z9")).toBeNull();
    expect(parsePracticeId("A1-1")).toBeNull();
  });

  it("'hepsi' seçilince A1'den C1'e her seviyeden kelime var", () => {
    const cefrs = new Set(practiceCandidates(pool, "mc_en_tr", "all").map((i) => i.cefr));
    expect([...cefrs].sort()).toEqual(["A1", "A2", "B1", "B2", "C1"]);
  });

  it("sadece şıklı: hepsi 4 şıklı soru", () => {
    const qs = buildPracticeQuestions(pool, "mc_tr_en", "all", seededRng(1));
    expect(qs).toHaveLength(PRACTICE_COUNT);
    for (const q of qs) {
      expect(q.public.kind).toBe("choice");
      expect(q.public.mode).toBe("mc_tr_en");
      expect(q.public.kind === "choice" && q.public.options).toHaveLength(4);
    }
  });

  it("sadece harf birleştirme: hepsi harf dizme", () => {
    const qs = buildPracticeQuestions(pool, "scramble", "all", seededRng(2));
    expect(qs).toHaveLength(PRACTICE_COUNT);
    expect(qs.every((q) => q.public.kind === "scramble")).toBe(true);
  });

  it("seviye seçilince sadece o seviyenin kelimeleri gelir", () => {
    const qs = buildPracticeQuestions(pool, "cloze", "C1", seededRng(3));
    expect(qs.length).toBeGreaterThan(0);
    expect(qs.every((q) => q.public.mode === "cloze" && getItem(q.itemIds[0]!)!.cefr === "C1")).toBe(true);
  });

  it("karışık birden çok etkinlik içerir", () => {
    const qs = buildPracticeQuestions(pool, "mixed", "all", seededRng(4));
    expect(new Set(qs.map((q) => q.public.mode)).size).toBeGreaterThanOrEqual(4);
  });
});
