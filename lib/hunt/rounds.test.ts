import { describe, expect, it } from "vitest";
import { getItem } from "@/lib/content";
import { gradeAnswer } from "@/lib/game/questions";
import { seededRng } from "@/lib/game/random";
import { buildHuntRound, edatOf, HUNT_MODES_FOR, overlaps, toWord } from "./rounds";
import { huntData } from "./words";

const rows = huntData().rows;
const rng = () => seededRng(42);

describe("Kelime Avı turları (sunucu)", () => {
  it("her satır içerikteki bir öğeye bağlı", () => {
    for (const r of rows) expect(getItem(r[9]), `${r[0]} → ${r[9]}`).toBeDefined();
  });

  it("her kaynak ve modda tur üretilir; sorular doğru cevabı tarayıcıya sızdırmaz", () => {
    for (const src of ["B", "F", "K"]) {
      for (const mode of HUNT_MODES_FOR[src]!) {
        const qs = buildHuntRound(rows, { src, unit: "all", mode, dir: "mix" }, {}, rng());
        expect(qs.length, `${src}/${mode}`).toBeGreaterThan(0);
        for (const q of qs) {
          const pub = JSON.stringify(q.public);
          expect(pub).not.toContain('"answer"');
          expect(pub).not.toContain('"accept"');
          expect(pub).not.toContain('"pairs"');
        }
      }
    }
  });

  it("Seç: 4 farklı şık, anlamı örtüşen şık yok, doğru cevap şıklarda", () => {
    const qs = buildHuntRound(rows, { src: "F", unit: "1", mode: "sec", dir: "en" }, {}, rng());
    expect(qs).toHaveLength(10);
    for (const q of qs) {
      const pub = q.public;
      if (pub.kind !== "choice") throw new Error("choice bekleniyordu");
      expect(new Set(pub.options).size).toBe(4);
      expect(pub.options).toContain(q.answer);
      expect(gradeAnswer(q, q.answer).results[0]!.correct).toBe(true);
      const words = q.optionRefs!.map((id) => toWord(rows.find((r) => r[0] === id)!));
      const right = words.find((w) => w.id === pub.ref)!;
      for (const w of words) if (w !== right) expect(overlaps(w.ts, right.ts), `${right.en} / ${w.en}`).toBe(false);
    }
  });

  it("Yaz: farklı yazımlar kabul, yanlış kabul edilmez", () => {
    const qs = buildHuntRound(rows, { src: "F", unit: "1", mode: "yaz", dir: "en" }, {}, rng());
    const q = qs[0]!;
    expect(gradeAnswer(q, q.answer.toUpperCase()).results[0]!.correct).toBe(true);
    expect(gradeAnswer(q, "zzzz").results[0]!.correct).toBe(false);
  });

  it("Eşleştir: en fazla 3 tahta × 5 çift; aynı tahtada eş anlamlı yok", () => {
    const qs = buildHuntRound(rows, { src: "B", unit: "2", mode: "es", dir: "en" }, {}, rng());
    expect(qs.length).toBeGreaterThan(0);
    expect(qs.length).toBeLessThanOrEqual(3);
    for (const q of qs) {
      if (q.public.kind !== "match") throw new Error("match bekleniyordu");
      expect(q.public.left.length).toBeLessThanOrEqual(5);
      expect(gradeAnswer(q, JSON.stringify(q.pairs)).results.every((r) => r.correct)).toBe(true);
    }
  });

  it("Kart: Bildim = doğru, Bilemedim = yanlış", () => {
    const q = buildHuntRound(rows, { src: "K", unit: "c", mode: "kart", dir: "en" }, {}, rng())[0]!;
    expect(gradeAnswer(q, "yes").results[0]!.correct).toBe(true);
    expect(gradeAnswer(q, "no").results[0]!.correct).toBe(false);
  });

  it("Tekrar kutusu: zor kelimeler turu yalnız yanlış yapılmış, ezberlenmemiş öğeleri sorar", () => {
    const w = toWord(rows.find((r) => r[1] === "F")!);
    const qs = buildHuntRound(rows, { src: "F", unit: "1", mode: "sec", dir: "en", hard: true }, { [w.itemId]: { box: 1, wrongCount: 2 } }, rng());
    expect(qs.flatMap((q) => q.itemIds)).toEqual([w.itemId]);
  });

  it("edat ayrıştırma", () => {
    expect(edatOf("excited (about sth)")).toEqual({ p: "about", q: "excited ___ (sth)" });
    expect(edatOf("look after")).toBeNull();
  });
});

describe("Sohbet bölümü", () => {
  it("10 konu, her konuda cümle var; Cevap ver sorusu onun repliğini gösterip doğru cevabı ister", () => {
    const s = rows.filter((r) => r[1] === "S");
    expect(s.length).toBeGreaterThanOrEqual(100);
    expect(new Set(s.map((r) => r[2])).size).toBe(10);
    for (const mode of HUNT_MODES_FOR.S!) {
      const qs = buildHuntRound(rows, { src: "S", unit: "all", mode, dir: "en" }, {}, rng());
      expect(qs.length, mode).toBeGreaterThan(0);
    }
    const qs = buildHuntRound(rows, { src: "S", unit: "6", mode: "cumle", dir: "en" }, {}, rng());
    for (const q of qs) {
      const pub = q.public;
      if (pub.kind !== "choice") throw new Error("choice bekleniyordu");
      expect(pub.prompt).toMatch(/^She: ".+" You: _____$/);
      expect(pub.options).toContain(q.answer);
      expect(new Set(pub.options).size).toBe(4);
    }
  });
});
