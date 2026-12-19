import { describe, expect, it } from "vitest";
import { huntData, patternEntries, topWords, TOP_COUNT } from "./words";

describe("Kelime Avı verisi", () => {
  const data = huntData();

  it("kaynaklar (Kitap, En Sık, Kalıplar, Sohbet) var ve her satırın kaynağı/ünitesi tanımlı", () => {
    expect(data.sources.map((s) => s.id)).toEqual(["B", "F", "K", "S"]);
    for (const r of data.rows) {
      const src = data.sources.find((s) => s.id === r[1]);
      expect(src, r[0]).toBeTruthy();
      expect(src!.units.some((u) => u.id === r[2]), `${r[0]} ünite ${r[2]}`).toBe(true);
      expect(r[3].trim() && r[5].trim(), r[0]).toBeTruthy();
    }
  });

  it("kimlikler benzersiz", () => {
    const ids = data.rows.map((r) => r[0]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("iki kitap tek bölümde, eksiksiz, 21 ünite", () => {
    expect(data.rows.filter((r) => r[1] === "B").length).toBe(741 + 721);
    expect(data.sources.find((s) => s.id === "B")!.units).toHaveLength(21);
    expect(data.rows.some((r) => r[1] === "E" || r[1] === "P")).toBe(false);
  });

  it("en sık listesi tam 3000 benzersiz kelime, 30 ünite", () => {
    const top = topWords();
    expect(top).toHaveLength(TOP_COUNT);
    expect(new Set(top.map((w) => w.en.toLowerCase())).size).toBe(TOP_COUNT);
    expect(data.sources.find((s) => s.id === "F")!.units).toHaveLength(30);
  });

  it("en az 200 kalıp; her örnek cümle kalıbı aynen içerir", () => {
    const ps = patternEntries();
    expect(ps.length).toBeGreaterThanOrEqual(200);
    for (const p of ps) {
      expect(p.exEn.toLowerCase().includes(p.en.toLowerCase()), `${p.en} → ${p.exEn}`).toBe(true);
      expect(["c", "p", "e", "s"]).toContain(p.kind);
      for (const w of p.wrongs) expect(w.toLowerCase(), p.en).not.toBe(p.en.toLowerCase());
    }
  });
});
