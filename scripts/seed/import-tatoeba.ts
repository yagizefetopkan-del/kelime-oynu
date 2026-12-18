// Tatoeba İngilizce–Türkçe çiftlerinden her kelimeye kısa (<= 12 kelime) örnek cümle seçer.
//
// Kaynak: https://tatoeba.org/en/downloads — Lisans: CC BY 2.0 FR (yazar adı belirtilmeli)
//
// Gerekli dosyalar (bz2'den açılmış hâlleri) data/tatoeba/ klasörüne:
//   eng_sentences_detailed.tsv   (Per-language -> English -> "Detailed sentences")
//   tur_sentences_detailed.tsv   (Per-language -> Turkish -> "Detailed sentences")
//   links.csv  VEYA  eng-tur_links.tsv   (cümle eşleşmeleri; ikisi de olur)
//
// "detailed" dosyaları her satırda: id \t dil \t metin \t kullanıcı \t eklenme \t değişme
// Yazar (kullanıcı) adı source_author alanına "EN: x · TR: y" olarak yazılır,
// /about sayfasında da listelenir.
//
// Çıktı: data/generated/examples.json (elle yazılmış cümleler uygulamada önceliklidir).
// Çalıştır: npm run data:tatoeba
//           npm run data:tatoeba -- --dir=C:/indirilenler/tatoeba --max-words=12

import { createReadStream, existsSync } from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { allWordTerms, arg, DATA_DIR, GENERATED_DIR, run, writeJson } from "./_lib";

type Sentence = { text: string; user: string | null };
type Pair = { engId: number; turId: number; en: string; tr: string; enUser: string | null; trUser: string | null };

async function* lines(file: string) {
  const rl = readline.createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) yield line;
}

function wordCount(s: string) {
  return s.trim().split(/\s+/).length;
}

function tokens(s: string): string[] {
  return s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
}

/** detailed dosyasını okur: id -> {text, user}. filter false dönerse satır atlanır. */
async function readDetailed(file: string, filter: (id: number, text: string) => boolean) {
  const map = new Map<number, Sentence>();
  for await (const line of lines(file)) {
    const [idStr, , text, user] = line.split("\t");
    const id = Number(idStr);
    if (!id || !text) continue;
    if (!filter(id, text)) continue;
    map.set(id, { text, user: user && user !== "\\N" ? user : null });
  }
  return map;
}

run(async () => {
  const dir = arg("dir") ?? path.join(DATA_DIR, "tatoeba");
  const maxWords = Number(arg("max-words") ?? "12");
  const engFile = path.join(dir, "eng_sentences_detailed.tsv");
  const turFile = path.join(dir, "tur_sentences_detailed.tsv");
  const linkFile = [path.join(dir, "eng-tur_links.tsv"), path.join(dir, "links.csv")].find(existsSync);

  for (const f of [engFile, turFile]) {
    if (!existsSync(f)) {
      console.error(`❌ ${f} bulunamadı. Dosya listesi için script'in başındaki açıklamaya bak.`);
      process.exit(1);
    }
  }
  if (!linkFile) {
    console.error(`❌ ${dir} içinde eng-tur_links.tsv veya links.csv bulunamadı.`);
    process.exit(1);
  }

  // 1) Türkçe cümleler (görece küçük)
  console.log("• Türkçe cümleler okunuyor...");
  const tur = await readDetailed(turFile, () => true);
  console.log(`  ${tur.size} Türkçe cümle`);

  // 2) Eşleşmeler: İngilizce id -> Türkçe id
  console.log("• Eşleşmeler okunuyor...");
  const engToTur = new Map<number, number>();
  for await (const line of lines(linkFile)) {
    const [a, b] = line.split("\t").map(Number);
    if (!a || !b) continue;
    if (tur.has(b) && !engToTur.has(a)) engToTur.set(a, b);
  }
  console.log(`  ${engToTur.size} İngilizce cümlenin Türkçe çevirisi var`);

  // 3) Sadece çevirisi olan ve kısa İngilizce cümleler
  console.log("• İngilizce cümleler okunuyor...");
  const eng = await readDetailed(
    engFile,
    (id, text) => engToTur.has(id) && wordCount(text) <= maxWords && wordCount(text) >= 3,
  );
  console.log(`  ${eng.size} uygun İngilizce cümle`);

  // 4) Kelime -> en iyi cümle indeksi (8 kelimeye yakın cümleler tercih edilir)
  const best = new Map<string, Pair>();
  const score = (p: Pair) => Math.abs(wordCount(p.en) - 8);
  for (const [engId, s] of eng) {
    const turId = engToTur.get(engId)!;
    const t = tur.get(turId)!;
    const pair: Pair = { engId, turId, en: s.text, tr: t.text, enUser: s.user, trUser: t.user };
    for (const tok of new Set(tokens(s.text))) {
      const current = best.get(tok);
      if (!current || score(pair) < score(current)) best.set(tok, pair);
    }
  }

  // 5) Uygulamadaki her kelime için en iyi cümleyi yaz.
  // Elle yazılmış örneği olan kelimelerde (A1 bölümleri) uygulama kendi cümlesini kullanır.
  const out: Record<string, { en: string; tr: string; author: string; ref: string }> = {};
  for (const term of allWordTerms()) {
    const pair = best.get(term);
    if (!pair) continue;
    out[term] = {
      en: pair.en,
      tr: pair.tr,
      author: `EN: ${pair.enUser ?? "anonim"} · TR: ${pair.trUser ?? "anonim"}`,
      ref: `tatoeba:${pair.engId}/${pair.turId}`,
    };
  }

  writeJson(path.join(GENERATED_DIR, "examples.json"), out);
  console.log(`✅ ${Object.keys(out).length} kelimeye örnek cümle bulundu (data/generated/examples.json).`);
});
