import { afterEach, describe, expect, it } from "vitest";
import { applyContentEdits, EMPTY_EDITS, getBaseItem, getItem, getLevel, makeNewItem, type ContentEdits } from "./content";
import { validateItemForm } from "./content-validate";

describe("validateItemForm", () => {
  const base = { type: "word", term: "  Apple ", meaningTr: "elma", cefr: "A1", approved: true };

  it("kelimeyi küçük harfe çevirir, boşlukları temizler", () => {
    const r = validateItemForm(base);
    expect(r.ok && r.value.term).toBe("apple");
    expect(r.ok && r.value.patch.distractors).toBeNull();
  });

  it("geçersiz kelime, seviye ve tür reddedilir", () => {
    expect(validateItemForm({ ...base, term: "elma1" }).ok).toBe(false);
    expect(validateItemForm({ ...base, cefr: "C2" }).ok).toBe(false);
    expect(validateItemForm({ ...base, type: "hack" }).ok).toBe(false);
  });

  it("onaylı öğe için Türkçe anlam şart; onaysız taslak olabilir", () => {
    expect(validateItemForm({ ...base, meaningTr: " " }).ok).toBe(false);
    expect(validateItemForm({ ...base, meaningTr: "", approved: false }).ok).toBe(true);
  });

  it("collocation onayı için en az 2 yanlış kalıp; doğru cevap yanlışlarda olamaz", () => {
    const c = { type: "collocation", term: "make a decision", meaningTr: "karar vermek", cefr: "A2", approved: true };
    expect(validateItemForm({ ...c, distractors: "do a decision" }).ok).toBe(false);
    expect(validateItemForm({ ...c, distractors: "do a decision\nMake a decision" }).ok).toBe(false);
    const ok = validateItemForm({ ...c, distractors: "do a decision\n\ntake a decision\ndo a decision" });
    expect(ok.ok && ok.value.patch.distractors).toEqual(["do a decision", "take a decision"]);
  });
});

describe("applyContentEdits", () => {
  afterEach(() => applyContentEdits(EMPTY_EDITS));

  it("düzeltme uygulanır, orijinal korunur; yeni A1 kelimesi konusundaki bölüme katılır", () => {
    const original = getItem("word:hello")!;
    const added = makeNewItem({ type: "word", term: "Howdy", cefr: "A1", topic: original.topic, meaningTr: "selam" });
    const edits: ContentEdits = {
      version: 5,
      patches: { "word:hello": { meaningTr: "merhaba!", updatedAt: "" } },
      added: [{ ...added, createdAt: "" }],
    };
    applyContentEdits(edits);

    expect(getItem("word:hello")!.meaningTr).toBe("merhaba!");
    expect(getBaseItem("word:hello")!.meaningTr).toBe(original.meaningTr);
    expect(getItem("word:howdy")).toMatchObject({ source: "admin", meaningTr: "selam" });
    expect(getLevel("A1-1")!.itemIds).toContain("word:howdy");
    expect(getLevel("A1-boss")!.itemIds).toContain("word:howdy");

    applyContentEdits(EMPTY_EDITS);
    expect(getItem("word:howdy")).toBeUndefined();
    expect(getItem("word:hello")!.meaningTr).toBe(original.meaningTr);
  });
});
