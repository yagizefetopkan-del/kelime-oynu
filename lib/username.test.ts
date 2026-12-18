import { describe, expect, it } from "vitest";
import { isValidKey, parseName } from "./username";

describe("parseName", () => {
  it.each(["Ayşe", "Çağrı Öztürk", "ali_23", "Mehmet.K", "İsmail", "Zeynep-Nur", "AB", "Öğrenci 1"])(
    "%s kabul edilir",
    (name) => {
      expect(parseName(name).ok).toBe(true);
    },
  );

  it("boşlukları düzeltir, yazılan hâli korur", () => {
    const r = parseName("  Çağrı    Öztürk  ");
    expect(r).toEqual({ ok: true, key: "çağrı öztürk", display: "Çağrı Öztürk" });
  });

  it("büyük/küçük harf aynı oyuncu (Türkçe İ/I dahil)", () => {
    const a = parseName("İSMAİL");
    const b = parseName("ismail");
    expect(a.ok && b.ok && a.key === b.key).toBe(true);
    const c = parseName("IŞIK");
    expect(c.ok && c.key).toBe("ışık");
  });

  it.each([
    ["a", "en az"],
    ["x".repeat(25), "en fazla"],
    ["ali<script>", "sadece"],
    ["ayşe@mail", "sadece"],
    ["___", "en az bir harf"],
    ["   ", "en az"],
  ])("%s reddedilir", (name, msg) => {
    const r = parseName(name);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });
});

describe("isValidKey", () => {
  it("sadece normalize edilmiş anahtarı kabul eder", () => {
    expect(isValidKey("çağrı öztürk")).toBe(true);
    expect(isValidKey("Çağrı")).toBe(false);
    expect(isValidKey("a")).toBe(false);
  });
});
