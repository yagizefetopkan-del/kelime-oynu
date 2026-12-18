// Oyun içeriği (kelimeler, kalıplar, bölümler) — veritabanı yok, data/*.json dosyalarından gelir.
// JSON'lar derleme sırasında koda gömülür. Kelime Avı'nın düz metin listeleri (data/hunt/*.txt)
// çalışırken okunur; next.config.ts bunları Vercel paketine ekler.

import a1Lessons from "@/data/a1-lessons.json";
import a2Lessons from "@/data/lessons/a2.json";
import b1Lessons from "@/data/lessons/b1.json";
import b2Lessons from "@/data/lessons/b2.json";
import c1Lessons from "@/data/lessons/c1.json";
import dictionary from "@/data/generated/dictionary.json";
import examples from "@/data/generated/examples.json";
import ngsl from "@/data/generated/ngsl.json";
import patterns from "@/data/patterns.json";
import starterWords from "@/data/starter-words.json";
import { HUNT_ITEM_SOURCE, huntItemSeeds } from "@/lib/hunt/words";
import type { Cefr } from "@/lib/worlds";

export type ItemType =
  | "word"
  | "collocation"
  | "phrasal_verb"
  | "preposition"
  | "sentence_pattern"
  | "false_friend";

export type Item = {
  id: string;
  type: ItemType;
  term: string;
  meaningTr: string | null;
  pos: string | null;
  cefr: string;
  topic: string | null;
  exampleEn: string | null;
  exampleTr: string | null;
  /** 'manual' | 'tatoeba' */
  exampleSource: string | null;
  /** Tatoeba atfı: "EN: kullanıcı · TR: kullanıcı" */
  exampleAuthor: string | null;
  exampleRef: string | null;
  phonetic: string | null;
  audioUrl: string | null;
  /** Yanlış seçenekler (kural için data/patterns.json notuna bak) */
  distractors: string[] | null;
  explanation: string | null;
  /** 'manual' | 'phave' | 'ngsl' */
  source: string;
  /** Türkçe karşılığı kontrol edilmiş mi? Onaysız öğeler oyunda sorulmaz. */
  approved: boolean;
};

export type Level = {
  id: string; // ör. "A1-3", "A1-boss"
  cefr: Cefr;
  worldOrder: number;
  lessonOrder: number;
  title: string;
  topic: string | null;
  isBoss: boolean;
  itemIds: string[];
};

/** Yönetim panelinden değiştirilebilen alanlar */
export const EDITABLE_FIELDS = [
  "meaningTr",
  "pos",
  "cefr",
  "topic",
  "exampleEn",
  "exampleTr",
  "distractors",
  "explanation",
  "approved",
] as const;
export type ItemPatch = Partial<Pick<Item, (typeof EDITABLE_FIELDS)[number]>>;

/**
 * Yönetim panelinde yapılan değişiklikler. JSON dosyalarına yazılmaz (Vercel'de dosya
 * sistemi salt okunur); veri deposunda saklanır ve JSON içeriğinin üstüne uygulanır.
 */
export type ContentEdits = {
  version: number;
  patches: Record<string, ItemPatch & { updatedAt: string }>;
  added: (Item & { createdAt: string })[];
};

export const EMPTY_EDITS: ContentEdits = { version: 0, patches: {}, added: [] };

type LessonWord = { term: string; meaning_tr: string; pos: string; example_en: string; example_tr: string };
type LessonFile = { lessons: { order: number; topic: string; title: string; words: LessonWord[] }[] };

/** Dünya sırasına göre bölüm dosyaları */
const LESSON_FILES: { cefr: Cefr; worldOrder: number; lessons: LessonFile["lessons"] }[] = [
  { cefr: "A1", worldOrder: 1, lessons: (a1Lessons as LessonFile).lessons },
  { cefr: "A2", worldOrder: 2, lessons: (a2Lessons as LessonFile).lessons },
  { cefr: "B1", worldOrder: 3, lessons: (b1Lessons as LessonFile).lessons },
  { cefr: "B2", worldOrder: 4, lessons: (b2Lessons as LessonFile).lessons },
  { cefr: "C1", worldOrder: 5, lessons: (c1Lessons as LessonFile).lessons },
];

type DictEntry = { phonetic: string | null; audioUrl: string | null };
type ExampleEntry = { en: string; tr: string; author: string; ref: string };
type NgslEntry = { term: string; cefr: string; pos: string | null; meaningTr: string | null };

export function itemId(type: ItemType, term: string): string {
  return `${type}:${term.trim().toLowerCase()}`;
}

function makeItem(partial: Partial<Item> & Pick<Item, "type" | "term" | "cefr" | "source">): Item {
  const term = partial.term.trim().replace(/\s+/g, " ");
  const normalizedTerm = partial.type === "word" ? term.toLowerCase() : term;
  return {
    id: itemId(partial.type, normalizedTerm),
    meaningTr: null,
    pos: null,
    topic: null,
    exampleEn: null,
    exampleTr: null,
    exampleSource: null,
    exampleAuthor: null,
    exampleRef: null,
    phonetic: null,
    audioUrl: null,
    distractors: null,
    explanation: null,
    approved: true,
    ...partial,
    term: normalizedTerm,
  };
}

function build(edits: ContentEdits) {
  const items = new Map<string, Item>();
  const add = (item: Item) => {
    if (!items.has(item.id)) items.set(item.id, item);
  };

  // 1) Bölüm kelimeleri, A1–C1 (elle hazırlanmış, onaylı)
  for (const { cefr, lessons } of LESSON_FILES) {
    for (const lesson of lessons) {
      for (const w of lesson.words) {
        add(
          makeItem({
            type: "word",
            term: w.term,
            meaningTr: w.meaning_tr,
            pos: w.pos,
            cefr,
            topic: lesson.topic,
            exampleEn: w.example_en,
            exampleTr: w.example_tr,
            exampleSource: "manual",
            source: "manual",
          }),
        );
      }
    }
  }

  // 2) Kalıplar ve tuzaklar
  for (const p of patterns.items as (typeof patterns.items[number] & {
    topic?: string;
    distractors?: string[];
    explanation?: string;
  })[]) {
    add(
      makeItem({
        type: p.item_type as ItemType,
        term: p.term,
        meaningTr: p.meaning_tr,
        pos: "phrase",
        cefr: p.cefr,
        topic: p.topic ?? null,
        exampleEn: p.example_en ?? null,
        exampleTr: p.example_tr ?? null,
        exampleSource: p.example_en ? "manual" : null,
        distractors: p.distractors ?? null,
        explanation: p.explanation ?? null,
        source: p.item_type === "phrasal_verb" ? "phave" : "manual",
      }),
    );
  }

  // 3) A2–C1 başlangıç kelimeleri
  for (const w of starterWords.words) {
    add(
      makeItem({
        type: "word",
        term: w.term,
        meaningTr: w.meaning_tr,
        pos: w.pos,
        cefr: w.cefr,
        topic: w.topic,
        source: "manual",
      }),
    );
  }

  // 4) NGSL (npm run data:ngsl ile üretilir). Türkçesi olmayanlar onaysız.
  for (const n of ngsl as NgslEntry[]) {
    add(
      makeItem({
        type: "word",
        term: n.term,
        cefr: n.cefr,
        pos: n.pos,
        meaningTr: n.meaningTr,
        source: "ngsl",
        approved: Boolean(n.meaningTr),
      }),
    );
  }

  // 4b) Kelime Avı (kitap, en sık 3000, kalıplar). Ana oyunda aynısı varsa o öğe
  // kullanılır (ilerleme ortak); yoksa "hunt" kaynaklı yeni öğe. Bölümlere girmez.
  for (const s of huntItemSeeds()) {
    if (items.has(s.id)) continue;
    items.set(s.id, {
      ...makeItem({
        type: s.type,
        term: s.term,
        meaningTr: s.meaningTr,
        pos: s.pos,
        cefr: s.cefr,
        exampleEn: s.exampleEn,
        exampleTr: s.exampleTr,
        exampleSource: s.exampleEn ? "manual" : null,
        distractors: s.distractors,
        source: HUNT_ITEM_SOURCE,
      }),
      id: s.id,
    });
  }

  // 5) Zenginleştirme: fonetik/ses ve Tatoeba örnekleri
  const dict = dictionary as Record<string, DictEntry>;
  const ex = examples as Record<string, ExampleEntry>;
  for (const item of items.values()) {
    if (item.type !== "word") continue;
    const d = dict[item.term];
    if (d) {
      item.phonetic = d.phonetic;
      item.audioUrl = d.audioUrl;
    }
    const e = ex[item.term];
    if (e && !item.exampleEn) {
      item.exampleEn = e.en;
      item.exampleTr = e.tr;
      item.exampleSource = "tatoeba";
      item.exampleAuthor = e.author;
      item.exampleRef = e.ref;
    }
  }

  // 6) Yönetim panelinden eklenenler ve düzeltmeler
  for (const a of edits.added) {
    const { createdAt: _createdAt, ...item } = a;
    add({ ...item });
  }
  for (const [id, patch] of Object.entries(edits.patches)) {
    const item = items.get(id);
    if (!item) continue;
    const { updatedAt: _updatedAt, ...fields } = patch;
    Object.assign(item, fields);
  }

  // 7) Bölümler: her dünyanın bölümleri + Boss.
  //  - Panelden eklenen kelime, seviyesi ve konusu eşleşen bölüme katılır.
  //  - Kalıplar: konusu bölümle aynıysa o bölüme; konusuzsa o seviyenin
  //    bölümlerine sırayla dağıtılır.
  // Kelime Avı öğeleri bölümlere dağıtılmaz (dünyalar elle hazırlanmış içerikle kalır)
  const all = [...items.values()].filter((i) => i.source !== HUNT_ITEM_SOURCE);
  const addedIds = new Set(edits.added.map((a) => a.id));
  const levels: Level[] = [];
  for (const { cefr, worldOrder, lessons } of LESSON_FILES) {
    const topics = new Set(lessons.map((l) => l.topic));
    const loosePatterns = all
      .filter((i) => i.type !== "word" && i.cefr === cefr && !(i.topic && topics.has(i.topic)))
      .sort((a, b) => a.id.localeCompare(b.id));
    const worldLevels: Level[] = lessons.map((lesson, index) => {
      const words = [
        ...lesson.words.map((w) => itemId("word", w.term)),
        ...all
          .filter((i) => addedIds.has(i.id) && i.type === "word" && i.cefr === cefr && i.topic === lesson.topic)
          .map((i) => i.id),
      ];
      const lessonPatterns = [
        ...all.filter((i) => i.type !== "word" && i.cefr === cefr && i.topic === lesson.topic),
        ...loosePatterns.filter((_, j) => j % lessons.length === index),
      ].map((i) => i.id);
      return {
        id: `${cefr}-${lesson.order}`,
        cefr,
        worldOrder,
        lessonOrder: lesson.order,
        title: lesson.title,
        topic: lesson.topic,
        isBoss: false,
        itemIds: Array.from(new Set([...words, ...lessonPatterns])),
      };
    });
    levels.push(...worldLevels, {
      id: `${cefr}-boss`,
      cefr,
      worldOrder,
      lessonOrder: 999,
      title: `${cefr} Boss Sınavı`,
      topic: null,
      isBoss: true,
      // Boss, dünyadaki tüm bölümlerin öğelerinden karışık 30 soru seçer
      itemIds: Array.from(new Set(worldLevels.flatMap((l) => l.itemIds))),
    });
  }

  return { items, levels };
}

/** Sadece JSON dosyalarındaki içerik (değiştirilmez; applyContentEdits yeni nesne kurar) */
const baseContent = build(EMPTY_EDITS);
let content = baseContent;
let contentVersion = 0;

/**
 * Panel değişikliklerini uygular (sürüm aynıysa yeniden kurmaz). Sunucuda
 * lib/content-store.ts → ensureContent() çağırır.
 */
export function applyContentEdits(edits: ContentEdits): void {
  if (edits.version === contentVersion) return;
  content = build(edits);
  contentVersion = edits.version;
}

/** Sadece JSON dosyalarındaki öğe (panelde "varsayılana dön" için) */
export function getBaseItem(id: string): Item | undefined {
  return baseContent.items.get(id);
}

export function makeNewItem(
  fields: Pick<Item, "type" | "term" | "cefr"> & Partial<Item>,
): Item {
  return makeItem({ ...fields, source: "admin" });
}

export function getItems(): Item[] {
  return [...content.items.values()];
}

export function getItem(id: string): Item | undefined {
  return content.items.get(id);
}

export function getLevels(): Level[] {
  return content.levels;
}

export function getLevel(id: string): Level | undefined {
  return content.levels.find((l) => l.id === id);
}

export function getLevelsByCefr(cefr: string): Level[] {
  return content.levels
    .filter((l) => l.cefr === cefr)
    .sort((a, b) => a.lessonOrder - b.lessonOrder);
}
