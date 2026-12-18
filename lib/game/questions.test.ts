import { describe, expect, it } from "vitest";
import { getItem, getItems, getLevel } from "@/lib/content";
import {
  buildBossQuestions,
  buildLessonQuestions,
  clozeSentence,
  fitsMode,
  gradeAnswer,
  MATCH_SIZE,
  questionForItem,
  type ServerQuestion,
} from "./questions";
import { seededRng } from "./random";

const pool = getItems();
const lessonItems = (id: string) => getLevel(id)!.itemIds.map((i) => getItem(i)!);

describe("bölüm soruları", () => {
  const qs = buildLessonQuestions(lessonItems("A1-6"), pool, seededRng(1));

  it("her öğe için bir soru + bir Eşleştir turu", () => {
    const items = lessonItems("A1-6");
    expect(qs.filter((q) => q.public.kind !== "match")).toHaveLength(items.length);
    const match = qs.filter((q) => q.public.kind === "match");
    expect(match).toHaveLength(1);
    expect(match[0]!.itemIds).toHaveLength(MATCH_SIZE);
  });

  it("dört soru türü kullanılır (seçmeli, harf dizme, dinle-yaz, eşleştir)", () => {
    const kinds = new Set(qs.map((q) => q.public.kind));
    expect(kinds).toEqual(new Set(["choice", "scramble", "type", "match"]));
  });

  it("çoktan seçmelide 4 benzersiz seçenek var ve doğru cevap içinde", () => {
    for (const q of qs) {
      if (q.public.kind !== "choice") continue;
      expect(q.public.options).toHaveLength(4);
      expect(new Set(q.public.options).size).toBe(4);
      expect(q.public.options).toContain(q.answer);
    }
  });

  it("tarayıcıya giden soruda doğru cevap yok", () => {
    for (const q of qs) {
      const json = JSON.stringify(q.public);
      expect(json).not.toContain('"answer"');
      expect(json).not.toContain('"pairs"');
    }
  });
});

describe("cevap kontrolü", () => {
  const rng = seededRng(7);

  it("çoktan seçmeli", () => {
    const q = questionForItem(getItem("word:family")!, pool, rng, "mc_en_tr");
    expect(gradeAnswer(q, "aile").results[0]!.correct).toBe(true);
    const wrong = (q.public.kind === "choice" && q.public.options.find((o) => o !== "aile")) || "x";
    expect(gradeAnswer(q, wrong).results[0]!.correct).toBe(false);
  });

  it("harf dizme büyük/küçük harf ve boşluk duyarsız", () => {
    const q = questionForItem(getItem("word:kitchen")!, pool, rng, "scramble");
    expect(q.public.kind).toBe("scramble");
    expect(gradeAnswer(q, " KITCHEN ").results[0]!.correct).toBe(true);
    expect(gradeAnswer(q, "kitchne").results[0]!.correct).toBe(false);
  });

  it("çok kelimeli öğe harf dizmeye düşmez", () => {
    const q = questionForItem(getItem("word:thank you")!, pool, rng, "scramble");
    expect(q.public.kind).toBe("choice");
  });

  it("Tuzak Avı: sanılan anlam seçeneklerde var", () => {
    const q = questionForItem(getItem("false_friend:fabric")!, pool, rng);
    expect(q.public.mode).toBe("false_friend");
    expect(q.public.kind === "choice" && q.public.options).toContain("fabrika");
    expect(gradeAnswer(q, "kumaş").results[0]!.correct).toBe(true);
  });

  it("Kalıp Tamamla: make a mistake", () => {
    const q = questionForItem(getItem("collocation:make a mistake")!, pool, rng);
    expect(q.public.mode).toBe("pattern");
    expect(gradeAnswer(q, "do a mistake").results[0]!.correct).toBe(false);
    expect(gradeAnswer(q, "make a mistake").results[0]!.correct).toBe(true);
  });

  it("Eşleştir: her çift ayrı puanlanır", () => {
    const qs = buildLessonQuestions(lessonItems("A1-2"), pool, seededRng(3));
    const match = qs.find((q) => q.public.kind === "match") as ServerQuestion;
    const pairs = { ...match.pairs! };
    expect(gradeAnswer(match, JSON.stringify(pairs)).results.every((r) => r.correct)).toBe(true);

    // iki çifti yer değiştir -> 2 yanlış
    const [a, b] = Object.keys(pairs);
    [pairs[a!], pairs[b!]] = [pairs[b!]!, pairs[a!]!];
    const results = gradeAnswer(match, JSON.stringify(pairs)).results;
    expect(results.filter((r) => !r.correct)).toHaveLength(2);
    expect(gradeAnswer(match, "bozuk json").results.every((r) => !r.correct)).toBe(true);
  });
});

describe("Boss", () => {
  it("30 soru, Eşleştir yok", () => {
    const qs = buildBossQuestions(lessonItems("A1-boss"), pool, 30, seededRng(5));
    expect(qs).toHaveLength(30);
    expect(qs.some((q) => q.public.kind === "match")).toBe(false);
    expect(new Set(qs.map((q) => q.itemIds[0])).size).toBe(30);
  });
});

describe("Boşluk Doldur ve Dinle-Yaz", () => {
  const hello = getItem("word:hello")!;
  const boardGame = getItem("word:board game")!;

  it("örnek cümlede kelime boşluğa dönüşür; kelime cümlede yoksa mod uymaz", () => {
    expect(clozeSentence(hello)).toBe("_____, my name is Ali.");
    expect(clozeSentence({ ...hello, exampleEn: "Hi there." })).toBeNull();
    // Kelimenin başka bir kelimenin içinde geçmesi sayılmaz (ör. "pass" / "passport")
    expect(clozeSentence({ ...hello, term: "pass", exampleEn: "Show your passport." })).toBeNull();
  });

  it("Boşluk Doldur sorusu: doğru cevap seçeneklerde, Türkçe cümle ipucu", () => {
    const q = questionForItem(hello, pool, seededRng(3), "cloze");
    expect(q.public).toMatchObject({ kind: "choice", mode: "cloze", hint: hello.exampleTr });
    expect(q.public.kind === "choice" && q.public.options).toContain("hello");
    expect(q.answer).toBe("hello");
  });

  it("Dinle-Yaz: harf sayıları verilir; büyük harf ve fazla boşluk önemli değil", () => {
    const q = questionForItem(boardGame, pool, seededRng(4), "listen");
    expect(q.public).toMatchObject({ kind: "type", mode: "listen", wordLengths: [5, 4] });
    expect(gradeAnswer(q, "  Board   GAME. ").results[0]!.correct).toBe(true);
    expect(gradeAnswer(q, "bord game").results[0]!.correct).toBe(false);
  });

  it("uymayan mod düzgün bir moda düşer (iki kelimelik terim harf dizmeye girmez)", () => {
    expect(fitsMode(boardGame, "scramble")).toBe(false);
    expect(questionForItem(boardGame, pool, seededRng(5), "scramble").public.kind).toBe("choice");
  });

  it("bölümler 4+ farklı mod karıştırır", () => {
    const qs = buildLessonQuestions(lessonItems("B1-2"), pool, seededRng(6));
    const modes = new Set(qs.map((q) => q.public.mode));
    for (const m of ["cloze", "listen", "scramble", "match"]) expect(modes.has(m as never), m).toBe(true);
    expect(modes.size).toBeGreaterThanOrEqual(5);
  });
});
