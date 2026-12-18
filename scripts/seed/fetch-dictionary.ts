// Free Dictionary API ile fonetik ve ses (mp3) bağlantısı çeker -> data/generated/dictionary.json
//   GET https://api.dictionaryapi.dev/api/v2/entries/en/<kelime>
//
// - Daha önce işlenmiş kelimeler atlanır (dosya cache görevi görür).
// - İstekler arasında bekleme yapılır (varsayılan 400 ms); 429 gelirse geri çekilir.
// - İlerleme her 25 kelimede kaydedilir; yarıda kesilirse kaldığı yerden devam eder.
//
// Çalıştır: npm run data:dictionary
//           npm run data:dictionary -- --limit=50 --delay=600

import path from "node:path";
import { allWordTerms, arg, GENERATED_DIR, readJson, run, sleep, writeJson } from "./_lib";

const API = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const OUT = path.join(GENERATED_DIR, "dictionary.json");

type Phonetic = { text?: string; audio?: string };
type Entry = { phonetic?: string; phonetics?: Phonetic[] };
type Result = { phonetic: string | null; audioUrl: string | null };

async function fetchEntries(term: string, delayMs: number): Promise<Entry[] | null> {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(API + encodeURIComponent(term), { headers: { Accept: "application/json" } });
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500) {
      const wait = delayMs * 2 ** attempt * 2;
      console.log(`  ⏳ ${term}: HTTP ${res.status}, ${wait} ms bekleniyor...`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`${term}: HTTP ${res.status}`);
    return (await res.json()) as Entry[];
  }
  throw new Error(`${term}: çok fazla deneme`);
}

function extract(entries: Entry[]): Result {
  const all = entries.flatMap((e) => e.phonetics ?? []);
  const phonetic = entries.find((e) => e.phonetic)?.phonetic ?? all.find((p) => p.text)?.text ?? null;
  const withAudio = all.filter((p) => p.audio);
  // Önce Amerikan, sonra İngiliz, sonra herhangi biri
  const audio =
    withAudio.find((p) => p.audio!.includes("-us."))?.audio ??
    withAudio.find((p) => p.audio!.includes("-uk."))?.audio ??
    withAudio[0]?.audio ??
    null;
  return { phonetic, audioUrl: audio ? audio.replace(/^\/\//, "https://") : null };
}

run(async () => {
  const limit = Number(arg("limit") ?? "100000");
  const delayMs = Number(arg("delay") ?? "400");
  const results = readJson<Record<string, Result>>(OUT);

  const todo = allWordTerms().filter((t) => !(t in results)).slice(0, limit);
  console.log(`• ${todo.length} kelime işlenecek.`);

  let found = 0;
  for (const [i, term] of todo.entries()) {
    try {
      const entries = await fetchEntries(term, delayMs);
      results[term] = entries ? extract(entries) : { phonetic: null, audioUrl: null };
      if (entries) found++;
    } catch (err) {
      console.warn(`  ⚠️ ${term}:`, err instanceof Error ? err.message : err);
    }
    if ((i + 1) % 25 === 0) {
      writeJson(OUT, results);
      console.log(`  ${i + 1}/${todo.length}`);
    }
    await sleep(delayMs);
  }

  writeJson(OUT, results);
  console.log(`✅ ${found} kelimenin fonetik/ses bilgisi bulundu (data/generated/dictionary.json).`);
  console.log("ℹ️  Ses dosyaları Wiktionary kaynaklıdır (CC BY-SA); /about sayfasında atıf var.");
});
