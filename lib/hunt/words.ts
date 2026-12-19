// Kelime Avı veri kaynakları.
//  B : kitap wordlist'i (Elementary + Pre-Intermediate tek listede), ünite 1–21
//  F : en sık kullanılan 3000 kelime (bu proje için yazıldı), 100'lük dilimler
//  K : kalıplar (data/hunt/patterns.txt + data/patterns.json), türe göre
//  S : İzmir'de sohbet cümleleri, konulara göre (data/hunt/sohbet.txt)
//  O : dünyaların A1–C1 kelimeleri (içerikten, sayfa açılınca)
//
// Her satır ortak içerikteki bir öğeye bağlıdır (itemId). Aynı kelime ana oyunda da
// varsa aynı öğedir: XP, tekrar kutusu ve istatistikler ortak işler.

import { readFileSync } from "node:fs";
import path from "node:path";
import book from "@/data/hunt/book-words.json";
import patternsJson from "@/data/patterns.json";

/** [id, kaynak, ünite, ingilizce, tür, türkçe, örnek EN, örnek TR, yaygın yanlışlar, öğe kimliği] */
export type HuntRow = [string, string, string, string, string, string, string, string, string[], string];

export type HuntSource = { id: string; name: string; short: string; units: { id: string; label: string }[] };

export type HuntData = { sources: HuntSource[]; rows: HuntRow[] };

export const HUNT_ITEM_SOURCE = "hunt";
export const TOP_COUNT = 3000;
const TOP_UNIT = 100;
const DATA = path.join(process.cwd(), "data", "hunt");

/**
 * İki kitap tek "Kitap" bölümünde: üniteler 1'den 21'e art arda numaralanır
 * (Elementary Welcome + 1–10 → 1–11, Pre-Int 1–10 → 12–21).
 */
const BOOK_ORDER: [book: "E" | "P", unit: string, topic: string][] = [
  ["E", "W", "aile, mevsimler"],
  ["E", "1", "okul, dersler, günlük rutin"],
  ["E", "2", "hobiler, spor, müzik"],
  ["E", "3", "ev ve şehir"],
  ["E", "4", "hayvanlar, hava, doğa sporları"],
  ["E", "5", "yiyecek, ambalaj, internet güvenliği"],
  ["E", "6", "alışveriş ve giysiler"],
  ["E", "7", "sağlık, vücut, ev işleri"],
  ["E", "8", "meslekler, hayat olayları, edebiyat"],
  ["E", "9", "görünüş, malzemeler, telefon"],
  ["E", "10", "tatil, Amerikan İngilizcesi"],
  ["P", "1", "Welcome to my world"],
  ["P", "2", "Going places"],
  ["P", "3", "Spoiled for choice"],
  ["P", "4", "Personal space"],
  ["P", "5", "No limits"],
  ["P", "6", "You live and learn"],
  ["P", "7", "Progress report"],
  ["P", "8", "Overachiever"],
  ["P", "9", "Breaking news"],
  ["P", "10", "Material world"],
];
const BOOK_UNIT_OF = new Map(BOOK_ORDER.map(([b, u], i) => [`${b}:${u}`, String(i + 1)]));

export const PATTERN_KINDS: Record<string, string> = {
  c: "Kelime ortaklıkları (make / do / take…)",
  p: "Phrasal verb'ler",
  e: "Edatlı kalıplar",
  s: "Cümle kalıpları",
};
export const KIND_TYPE: Record<string, "collocation" | "phrasal_verb" | "preposition" | "sentence_pattern"> = {
  c: "collocation",
  p: "phrasal_verb",
  e: "preposition",
  s: "sentence_pattern",
};

/** Sözlük başlığının çekirdeği: "excited (about sth)" → "excited", "look after¹" → "look after". */
export function coreTerm(en: string): string {
  return en
    .replace(/[¹²]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/…|\.\.\./g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[,.;:!?]+$/, "")
    .toLowerCase();
}

/** Ana oyunla aynı kimlik kuralı (lib/content.ts → itemId). */
export const wordItemId = (en: string) => `word:${coreTerm(en)}`;
export const patternItemId = (kind: string, en: string) => `${KIND_TYPE[kind] ?? "collocation"}:${en.trim().toLowerCase()}`;

/** En sık listesinde sıraya göre kaba seviye (tekrar kutusu/yönetim paneli için). */
function topCefr(rank: number): string {
  return rank < 800 ? "A1" : rank < 1600 ? "A2" : rank < 2300 ? "B1" : rank < 2800 ? "B2" : "C1";
}

const lines = (file: string) =>
  readFileSync(path.join(DATA, file), "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

/** En sık 3000: dosya sırası = sıklık sırası; tekrar eden kelimenin ilki alınır. */
export function topWords(): { en: string; pos: string; tr: string }[] {
  const seen = new Set<string>();
  const out: { en: string; pos: string; tr: string }[] = [];
  for (const f of ["top-1.txt", "top-2.txt", "top-3.txt", "top-4.txt", "top-5.txt", "top-6.txt"]) {
    for (const l of lines(f)) {
      const [en, pos, tr] = l.split("|").map((s) => s.trim());
      if (!en || !pos || !tr) continue;
      const k = en.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ en, pos, tr });
      if (out.length === TOP_COUNT) return out;
    }
  }
  return out;
}

export type PatternEntry = { en: string; kind: string; tr: string; cefr: string; exEn: string; exTr: string; wrongs: string[] };

export function patternEntries(): PatternEntry[] {
  const out: PatternEntry[] = [];
  const seen = new Set<string>();
  const push = (p: PatternEntry) => {
    const k = p.en.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push(p);
  };
  for (const l of lines("patterns.txt")) {
    const [en, kind, tr, cefr, exEn, exTr, wrongs] = l.split("|").map((s) => s.trim());
    if (!en || !kind || !tr || !cefr || !exEn || !exTr) continue;
    push({ en, kind, tr, cefr, exEn, exTr, wrongs: wrongs ? wrongs.split(";").map((w) => w.trim()).filter(Boolean) : [] });
  }
  // Oyunun mevcut kalıpları (aynı kalıp varsa yukarıdaki alınır)
  const KIND: Record<string, string> = { collocation: "c", phrasal_verb: "p", preposition: "e", sentence_pattern: "s" };
  for (const p of patternsJson.items as { item_type: string; term: string; meaning_tr: string; cefr: string; example_en?: string; example_tr?: string; distractors?: string[] }[]) {
    const kind = KIND[p.item_type];
    // Cümle modunda boşluk bırakılabilsin diye örnek cümle kalıbı aynen içermeli
    if (!kind || !p.example_en || !p.example_tr || !p.example_en.toLowerCase().includes(p.term.toLowerCase())) continue;
    push({
      en: p.term,
      kind,
      tr: p.meaning_tr,
      cefr: p.cefr,
      exEn: p.example_en,
      exTr: p.example_tr,
      // Cümle kalıplarının yanlışları tam cümledir; boşluk sorusunda kullanılmaz
      wrongs: kind === "c" || kind === "e" ? (p.distractors ?? []) : [],
    });
  }
  return out;
}

/** Sohbet konuları (data/hunt/sohbet.txt'deki konu numaraları). */
export const SOHBET_TOPICS: { id: string; label: string; emoji: string; about: string }[] = [
  { id: "1", label: "Tanışma ve ilk sohbet", emoji: "👋", about: "Selamlaşma, nereli olduğunu sorma, buzları kırma" },
  { id: "2", label: "İzmir'i anlatma ve gezdirme", emoji: "🌅", about: "Kordon, Kemeraltı, Alsancak, Asansör, vapur, Çeşme, Efes" },
  { id: "3", label: "Onu tanımak: Almanya, okul, aile", emoji: "🇩🇪", about: "Memleketi, ne yaptığı, neyi özlediği" },
  { id: "4", label: "Hobiler, müzik, film", emoji: "🎧", about: "Ortak noktaları bulma" },
  { id: "5", label: "Yemek ve kahve", emoji: "☕", about: "Kumru, boyoz, Türk kahvesi, hesap ödeme" },
  { id: "6", label: "Buluşma teklif etme", emoji: "📅", about: "Kahveye çağırma, gün-saat-yer ayarlama, numara isteme" },
  { id: "7", label: "Hafif flört ve iltifat", emoji: "😊", about: "Kibar iltifatlar, ilgini gösterme, baskı yapmama" },
  { id: "8", label: "Dil bariyeri kurtarıcıları", emoji: "🛟", about: "Anlamadığında, kelime bulamadığında ne denir" },
  { id: "9", label: "Mesajlaşma", emoji: "💬", about: "Günaydın, eve vardın mı, yoldayım" },
  { id: "10", label: "Sohbeti sürdürme ve tepkiler", emoji: "🔁", about: "Gerçekten mi? Bu harika! Ben de öyle!" },
];

export type SohbetEntry = { topic: string; en: string; tr: string; herEn: string; herTr: string };

/** Sohbet cümleleri: konu|EN|TR|onun repliği EN|repliğin TR */
export function sohbetEntries(): SohbetEntry[] {
  const seen = new Set<string>();
  const out: SohbetEntry[] = [];
  for (const l of lines("sohbet.txt")) {
    const [topic, en, tr, herEn = "", herTr = ""] = l.split("|").map((s) => s.trim());
    if (!topic || !en || !tr || seen.has(en.toLowerCase())) continue;
    seen.add(en.toLowerCase());
    out.push({ topic, en, tr, herEn, herTr });
  }
  return out;
}

/** "Cevap ver" sorusunun cümlesi: onun repliği + boşluğa gelecek senin cevabın. */
export const sohbetExample = (e: SohbetEntry) => (e.herEn ? `She: "${e.herEn}" You: ${e.en}` : "");

/** İçeriğe eklenecek Kelime Avı öğesi (ana oyunda aynısı yoksa). */
export type HuntItemSeed = {
  id: string;
  type: "word" | "collocation" | "phrasal_verb" | "preposition" | "sentence_pattern";
  term: string;
  meaningTr: string;
  pos: string;
  cefr: string;
  exampleEn: string | null;
  exampleTr: string | null;
  distractors: string[] | null;
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type Static = { data: HuntData; seeds: HuntItemSeed[] };
let cache: Static | null = null;

function buildStatic(): Static {
  const rows: HuntRow[] = [];
  const seeds = new Map<string, HuntItemSeed>();
  const seed = (s: HuntItemSeed) => {
    if (!seeds.has(s.id)) seeds.set(s.id, s);
  };

  // Kitap: [id, kitap, ünite, en, tür, tr] → tek "B" bölümü
  for (const r of book as unknown as [string, string, string, string, string, string][]) {
    const unit = r.length >= 6 ? BOOK_UNIT_OF.get(`${r[1]}:${r[2]}`) : undefined;
    if (!unit || !coreTerm(r[3])) continue;
    const itemId = wordItemId(r[3]);
    rows.push([r[0], "B", unit, r[3], r[4], r[5], "", "", [], itemId]);
    seed({ id: itemId, type: "word", term: r[3], meaningTr: r[5], pos: r[4], cefr: r[1] === "E" ? "A2" : "B1", exampleEn: null, exampleTr: null, distractors: null });
  }

  topWords().forEach((w, i) => {
    const itemId = wordItemId(w.en);
    rows.push([`F-${slug(w.en)}`, "F", String(Math.floor(i / TOP_UNIT) + 1), w.en, w.pos, w.tr, "", "", [], itemId]);
    seed({ id: itemId, type: "word", term: w.en, meaningTr: w.tr, pos: w.pos, cefr: topCefr(i), exampleEn: null, exampleTr: null, distractors: null });
  });

  for (const p of patternEntries()) {
    const itemId = patternItemId(p.kind, p.en);
    rows.push([`K-${slug(p.en)}`, "K", p.kind, p.en, "phrase", p.tr, p.exEn, p.exTr, p.wrongs, itemId]);
    seed({
      id: itemId,
      type: KIND_TYPE[p.kind] ?? "collocation",
      term: p.en,
      meaningTr: p.tr,
      pos: "phrase",
      cefr: p.cefr,
      exampleEn: p.exEn,
      exampleTr: p.exTr,
      // Tekrarda "Kalıp Tamamla" sorusu için en az 3 yanlış biçim gerekir
      distractors: p.wrongs.length >= 3 && (p.kind === "c" || p.kind === "e") ? p.wrongs : null,
    });
  }

  // Sohbet: konuşma cümleleri (cümle kalıbı öğesi; tekrar kutusu ve Günlük Tekrar ortak)
  for (const e of sohbetEntries()) {
    const itemId = patternItemId("s", e.en);
    const exEn = sohbetExample(e);
    const exTr = e.herTr ? `Onun dediği: ${e.herTr}` : "";
    rows.push([`S-${slug(e.en)}`, "S", e.topic, e.en, "phrase", e.tr, exEn, exTr, [], itemId]);
    seed({
      id: itemId,
      type: "sentence_pattern",
      term: e.en,
      meaningTr: e.tr,
      pos: "phrase",
      cefr: "A2",
      exampleEn: exEn || null,
      exampleTr: exTr || null,
      distractors: null,
    });
  }

  const topUnits = Math.ceil(rows.filter((r) => r[1] === "F").length / TOP_UNIT);
  const sources: HuntSource[] = [
    {
      id: "B",
      name: "Kitap kelimeleri",
      short: "Kitap",
      units: BOOK_ORDER.map(([, , topic], i) => ({ id: String(i + 1), label: `Ünite ${i + 1} · ${topic}` })),
    },
    {
      id: "F",
      name: "En sık 3000 kelime",
      short: "En Sık 3000",
      units: Array.from({ length: topUnits }, (_, i) => ({
        id: String(i + 1),
        label: `${i * TOP_UNIT + 1}–${(i + 1) * TOP_UNIT}. kelimeler`,
      })),
    },
    { id: "K", name: "Kalıplar", short: "Kalıplar", units: Object.entries(PATTERN_KINDS).map(([id, label]) => ({ id, label })) },
    {
      id: "S",
      name: "İzmir'de sohbet cümleleri",
      short: "Sohbet",
      units: SOHBET_TOPICS.map((t) => ({ id: t.id, label: `${t.emoji} ${t.label}` })),
    },
  ];
  return { data: { sources, rows }, seeds: [...seeds.values()] };
}

/** Kitap, En Sık 3000 ve Kalıplar (dosyalardan; bir kez okunur). */
export function huntData(): HuntData {
  return (cache ??= buildStatic()).data;
}

/** Ortak içeriğe eklenecek öğeler (lib/content.ts kullanır). */
export function huntItemSeeds(): HuntItemSeed[] {
  return (cache ??= buildStatic()).seeds;
}

/** Dünyalardaki (A1–C1) oyun kelimeleri: yönetim panelindeki düzenlemelerle birlikte. */
export const GAME_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export function gameSource(): HuntSource {
  return {
    id: "O",
    name: "Dünyaların kelimeleri (A1–C1)",
    short: "Dünyalar",
    units: GAME_LEVELS.map((l) => ({ id: l, label: `${l} dünyası` })),
  };
}
export function gameRows(
  items: {
    id: string;
    type: string;
    term: string;
    meaningTr: string | null;
    pos: string | null;
    cefr: string;
    exampleEn: string | null;
    exampleTr: string | null;
    source: string;
    approved: boolean;
  }[],
): HuntRow[] {
  const rows: HuntRow[] = [];
  for (const it of items) {
    if (it.type !== "word" || it.source === HUNT_ITEM_SOURCE || !it.approved || !it.meaningTr) continue;
    if (!(GAME_LEVELS as readonly string[]).includes(it.cefr)) continue;
    rows.push([`O-${it.id}`, "O", it.cefr, it.term, it.pos ?? "n", it.meaningTr, it.exampleEn ?? "", it.exampleTr ?? "", [], it.id]);
  }
  return rows;
}
