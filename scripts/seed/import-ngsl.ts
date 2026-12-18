// NGSL 1.2 CSV -> data/generated/ngsl.json
//
// Kaynak: New General Service List 1.2 — Browne, C., Culligan, B. & Phillips, J. (2013)
// Lisans: CC BY-SA 4.0 — https://www.newgeneralservicelist.com/new-general-service-list
//
// Dosyayı indirip data/ngsl.csv olarak kaydet (veya --file=yol ver).
// Sütun adları esnek okunur:
//   kelime : lemma | word | headword | ngsl | term   (bulunamazsa ilk sütun)
//   seviye : cefr | level                           (yoksa 'unrated')
//   tür    : pos | part of speech
//   türkçe : meaning_tr | turkish | tr              (varsa)
//
// Türkçe anlamı olmayan kelimeler uygulamada "onaysız" sayılır ve oyunda sorulmaz.
// Çalıştır: npm run data:ngsl

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { detectDelimiter, parseCsv } from "./_csv";
import { arg, DATA_DIR, GENERATED_DIR, run, writeJson } from "./_lib";

const VALID_CEFR = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);

function findColumn(header: string[], candidates: string[]): number {
  const lower = header.map((h) => h.trim().toLowerCase());
  for (const c of candidates) {
    const idx = lower.indexOf(c);
    if (idx !== -1) return idx;
  }
  return -1;
}

run(async () => {
  const file = arg("file") ?? path.join(DATA_DIR, "ngsl.csv");
  if (!existsSync(file)) {
    console.error(`❌ ${file} bulunamadı.`);
    console.error("   NGSL 1.2 CSV dosyasını https://www.newgeneralservicelist.com adresinden indirip");
    console.error("   data/ngsl.csv olarak kaydet veya --file=dosya/yolu.csv ver.");
    process.exit(1);
  }

  const text = readFileSync(file, "utf8");
  const rows = parseCsv(text, detectDelimiter(text));
  if (rows.length === 0) throw new Error("CSV boş.");

  const header = rows[0] ?? [];
  let termCol = findColumn(header, ["lemma", "word", "headword", "ngsl", "term"]);
  const cefrCol = findColumn(header, ["cefr", "level", "cefr level"]);
  const posCol = findColumn(header, ["pos", "part of speech"]);
  const trCol = findColumn(header, ["meaning_tr", "turkish", "tr", "türkçe"]);

  let dataRows = rows.slice(1);
  if (termCol === -1) {
    termCol = 0;
    const looksLikeHeader = header.some((h) => /rank|freq|sfi|count|cefr|level|pos/i.test(h));
    if (!looksLikeHeader) dataRows = rows;
  }

  const seen = new Set<string>();
  const out: { term: string; cefr: string; pos: string | null; meaningTr: string | null }[] = [];
  for (const r of dataRows) {
    const raw = (r[termCol] ?? "").trim();
    if (!raw || !/^[a-zA-Z][a-zA-Z' -]*$/.test(raw)) continue;
    const term = raw.toLowerCase();
    if (seen.has(term)) continue;
    seen.add(term);

    const cefrRaw = cefrCol >= 0 ? (r[cefrCol] ?? "").trim().toUpperCase() : "";
    const meaning = trCol >= 0 ? (r[trCol] ?? "").trim() : "";
    out.push({
      term,
      cefr: VALID_CEFR.has(cefrRaw) ? cefrRaw : "unrated",
      pos: posCol >= 0 ? (r[posCol] ?? "").trim() || null : null,
      meaningTr: meaning || null,
    });
  }

  writeJson(path.join(GENERATED_DIR, "ngsl.json"), out);
  console.log(`✅ ${out.length} NGSL kelimesi data/generated/ngsl.json dosyasına yazıldı.`);
  console.log("ℹ️  Uygulamada zaten olan kelimeler (A1 bölümleri vb.) elle girilmiş hâliyle kalır.");
});
