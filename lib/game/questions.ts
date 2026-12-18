// Soru üretimi ve cevap kontrolü — saf fonksiyonlar.
// ServerQuestion doğru cevabı içerir ve SADECE sunucuda tutulur;
// tarayıcıya yalnızca PublicQuestion gönderilir.

import type { Item } from "@/lib/content";
import { sample, shuffle, type Rng } from "./random";

export type Mode =
  | "mc_en_tr" // İngilizce -> Türkçe çoktan seçmeli
  | "mc_tr_en" // Türkçe -> İngilizce çoktan seçmeli
  | "pattern" // Kalıp Tamamla: doğru kalıbı seç (make/do/take...)
  | "sentence" // doğru cümleyi seç (cümle kalıpları)
  | "false_friend" // Tuzak Avı: gerçek anlamı seç
  | "cloze" // Boşluk Doldur: örnek cümledeki boşluğa doğru kelime
  | "scramble" // Harf Dizme
  | "listen" // Dinle-Yaz: sesi dinle, kelimeyi yaz
  | "match" // Eşleştir (6 çift, 30 sn)
  | "prep" // Kelime Avı · Edat: boşluğa doğru edat
  | "write" // Kelime Avı · Yaz: Türkçesini gör, İngilizcesini yaz
  | "card"; // Kelime Avı · Kart: kendini değerlendir (XP yok)

/** Kelime soruları için kullanılabilecek modlar */
export type WordMode = "mc_en_tr" | "mc_tr_en" | "scramble" | "cloze" | "listen";

/** Kelime Avı soruları hangi listedeki satırı sorduğunu taşır (ekranda tür/ses/ipucu için). */
type HuntRef = { ref?: string };

export type ChoiceQuestion = HuntRef & {
  kind: "choice";
  mode: Exclude<Mode, "scramble" | "match" | "listen" | "write" | "card">;
  instruction: string;
  prompt: string;
  /** Telaffuz düğmesi gösterilsin mi (prompt İngilizce ise) */
  speak: string | null;
  /** Soru altındaki yardımcı metin (ör. cümlenin Türkçesi) */
  hint?: string | null;
  options: string[];
};

export type TypeQuestion = HuntRef & {
  kind: "type";
  mode: "listen" | "write";
  /** Yaz: harf yerleri (harf → "_", diğerleri aynen) ve ipucu harfi */
  mask?: string;
  firstLetter?: string;
  instruction: string;
  /** Tarayıcının seslendireceği metin */
  speak: string;
  /** Her kelimenin harf sayısı (ör. "board game" -> [5, 4]) */
  wordLengths: number[];
  /** Tarayıcı seslendiremezse gösterilecek yedek ipucu (Türkçe anlam) */
  fallbackPrompt: string;
};

export type ScrambleQuestion = HuntRef & {
  kind: "scramble";
  mode: "scramble";
  instruction: string;
  prompt: string;
  letters: string[];
};

export type MatchQuestion = {
  kind: "match";
  mode: "match";
  instruction: string;
  timeLimitSec: number;
  left: { id: string; text: string }[];
  right: { id: string; text: string }[];
};

/** Kelime Avı · Kart: ön yüz, çevirince arka yüz; "yes" (bildim) / "no" (bilemedim). XP vermez. */
export type CardQuestion = HuntRef & {
  kind: "card";
  mode: "card";
  instruction: string;
  front: string;
  back: string;
  speak: string;
  example: string | null;
};

export type PublicQuestion = ChoiceQuestion | ScrambleQuestion | MatchQuestion | TypeQuestion | CardQuestion;

export type ServerQuestion = {
  public: PublicQuestion;
  itemIds: string[];
  /** choice/scramble için doğru cevap metni */
  answer: string;
  /** Yaz: kabul edilen yazımlar (harf/rakam dışı karakterler atılmış, küçük harf) */
  accept?: string[];
  /** Kelime Avı: seçeneklerin hangi satırdan geldiği ("Neden karıştı?" ipucu için; gizli) */
  optionRefs?: (string | null)[];
  /** Kelime Avı Eşleştir: sol/sağ kimlik → satır (yanlış eşleşmede ipucu için; gizli) */
  pairRefs?: Record<string, string>;
  /** match için leftId -> rightId */
  pairs?: Record<string, string>;
  /** match için leftId -> itemId */
  pairItems?: Record<string, string>;
  explanation: string | null;
};

export const MATCH_SIZE = 6;
export const MATCH_TIME_SEC = 30;
const OPTION_COUNT = 4;

const norm = (s: string) => s.trim().toLocaleLowerCase("tr-TR");

function uniqueBy<T>(arr: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return arr.filter((x) => {
    const k = key(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Doğru cevap + havuzdan rastgele yanlış seçenekler (aynı seviye öncelikli). */
function buildOptions(
  correct: string,
  candidates: string[],
  rng: Rng,
  preferred: string[] = [],
): string[] {
  const clean = (list: string[]) =>
    uniqueBy(
      list.filter((c) => c && norm(c) !== norm(correct)),
      norm,
    );
  const first = sample(clean(preferred), OPTION_COUNT - 1, rng);
  const rest = sample(
    clean(candidates).filter((c) => !first.some((f) => norm(f) === norm(c))),
    OPTION_COUNT - 1 - first.length,
    rng,
  );
  return shuffle([correct, ...first, ...rest], rng);
}

export function canScramble(item: Item): boolean {
  return item.type === "word" && /^[a-z]{3,10}$/.test(item.term);
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Örnek cümlede terimin kendisi (tam kelime olarak) geçiyorsa boşluklu hâli. */
export function clozeSentence(item: Item): string | null {
  if (item.type !== "word" || !item.exampleEn) return null;
  const re = new RegExp(`(^|[^A-Za-z'])(${escapeRegExp(item.term)})(?=$|[^A-Za-z'])`, "i");
  if (!re.test(item.exampleEn)) return null;
  return item.exampleEn.replace(re, "$1_____");
}

/** Dinle-Yaz: harf, boşluk, tire ve kesme işaretinden oluşan, en fazla 3 kelimelik terimler. */
export function canListen(item: Item): boolean {
  return item.type === "word" && /^[a-z][a-z' -]{1,24}$/.test(item.term) && item.term.split(" ").length <= 3;
}

export function fitsMode(item: Item, mode: WordMode): boolean {
  switch (mode) {
    case "scramble":
      return canScramble(item);
    case "cloze":
      return clozeSentence(item) !== null;
    case "listen":
      return canListen(item);
    default:
      return true;
  }
}

/** Yazılan cevabı karşılaştırmak için: küçük harf, fazla boşluk ve baştaki/sondaki noktalama yok. */
export function normalizeTyped(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/^[\s.,!?;:"]+|[\s.,!?;:"]+$/g, "")
    .replace(/\s+/g, " ");
}

/** Yaz karşılaştırması: büyük/küçük harf, boşluk, tire, kesme ve aksan farkı önemsiz. */
export function looseKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function scrambleLetters(term: string, rng: Rng): string[] {
  const letters = term.split("");
  for (let i = 0; i < 10; i++) {
    const s = shuffle(letters, rng);
    if (s.join("") !== term) return s;
  }
  return [...letters].reverse();
}

function sameType(pool: Item[], item: Item) {
  return pool.filter((p) => p.type === item.type && p.id !== item.id && p.approved);
}

/** Bir öğe için tek soru üretir. preferredMode verilmezse türe göre seçilir. */
export function questionForItem(
  item: Item,
  pool: Item[],
  rng: Rng,
  preferredMode?: WordMode,
): ServerQuestion {
  const others = sameType(pool, item);
  const sameLevel = others.filter((o) => o.cefr === item.cefr);
  const base = { itemIds: [item.id], explanation: item.explanation };
  const meaning = item.meaningTr ?? "";

  // Tuzak Avı: yanlış seçenekler (sanılan anlam) öğenin kendisinde
  if (item.type === "false_friend") {
    return {
      ...base,
      answer: meaning,
      public: {
        kind: "choice",
        mode: "false_friend",
        instruction: "Tuzak Avı! Bu kelimenin GERÇEK anlamı hangisi?",
        prompt: item.term,
        speak: item.term,
        options: buildOptions(meaning, others.map((o) => o.meaningTr ?? ""), rng, item.distractors ?? []),
      },
    };
  }

  // Cümle kalıbı: doğru cümleyi seç
  if (item.type === "sentence_pattern" && item.exampleEn && item.distractors?.length) {
    return {
      ...base,
      answer: item.exampleEn,
      public: {
        kind: "choice",
        mode: "sentence",
        instruction: `Kalıp: ${item.term} — Doğru cümle hangisi?`,
        prompt: item.exampleTr ?? meaning,
        speak: null,
        options: buildOptions(item.exampleEn, [], rng, item.distractors),
      },
    };
  }

  // Collocation / edat kalıbı: doğru biçimi seç
  if ((item.type === "collocation" || item.type === "preposition") && item.distractors?.length) {
    return {
      ...base,
      answer: item.term,
      public: {
        kind: "choice",
        mode: "pattern",
        instruction: "Kalıp Tamamla: doğru İngilizce kalıp hangisi?",
        prompt: meaning,
        speak: null,
        options: buildOptions(item.term, [], rng, item.distractors),
      },
    };
  }

  // İstenen mod bu öğeye uymuyorsa İngilizce -> Türkçe çoktan seçmeliye düş
  const cloze = preferredMode === "cloze" ? clozeSentence(item) : null;
  const mode: WordMode = preferredMode && fitsMode(item, preferredMode) ? preferredMode : "mc_en_tr";

  if (mode === "cloze" && cloze) {
    // Yanlış seçenekler: aynı sözcük türü ama FARKLI konudan (aynı konudaki bir
    // kelime cümleye de uyabilir, iki doğru cevaplı soru olmasın)
    const samePos = others.filter((o) => o.pos === item.pos && o.type === "word" && o.topic !== item.topic);
    return {
      ...base,
      answer: item.term,
      public: {
        kind: "choice",
        mode: "cloze",
        instruction: "Boşluk Doldur: cümleyi tamamlayan kelime hangisi?",
        prompt: cloze,
        speak: null,
        hint: item.exampleTr,
        options: buildOptions(
          item.term,
          samePos.map((o) => o.term),
          rng,
          samePos.filter((o) => o.cefr === item.cefr).map((o) => o.term),
        ),
      },
    };
  }

  if (mode === "listen") {
    return {
      ...base,
      answer: item.term,
      public: {
        kind: "type",
        mode: "listen",
        instruction: "Dinle-Yaz: duyduğun kelimeyi yaz.",
        speak: item.term,
        wordLengths: item.term.split(" ").map((w) => w.length),
        fallbackPrompt: meaning,
      },
    };
  }

  if (mode === "scramble") {
    return {
      ...base,
      answer: item.term,
      public: {
        kind: "scramble",
        mode: "scramble",
        instruction: "Harf Dizme: harfleri doğru sıraya koy.",
        prompt: meaning,
        letters: scrambleLetters(item.term, rng),
      },
    };
  }

  if (mode === "mc_tr_en") {
    return {
      ...base,
      answer: item.term,
      public: {
        kind: "choice",
        mode: "mc_tr_en",
        instruction: "İngilizcesi hangisi?",
        prompt: meaning,
        speak: null,
        options: buildOptions(item.term, others.map((o) => o.term), rng, sameLevel.map((o) => o.term)),
      },
    };
  }

  return {
    ...base,
    answer: meaning,
    public: {
      kind: "choice",
      mode: "mc_en_tr",
      instruction: "Türkçesi hangisi?",
      prompt: item.term,
      speak: item.term,
      options: buildOptions(
        meaning,
        others.map((o) => o.meaningTr ?? ""),
        rng,
        sameLevel.map((o) => o.meaningTr ?? ""),
      ),
    },
  };
}

/** Eşleştir: 6 kelime — 6 anlam. */
export function matchQuestion(items: Item[], rng: Rng): ServerQuestion {
  const chosen = items.slice(0, MATCH_SIZE);
  const leftIds = chosen.map((_, i) => `L${i}`);
  // Sağ sütun kimlikleri sıradan bağımsız olsun diye rastgele
  const rightIds = chosen.map(() => `R${Math.floor(rng() * 1e9).toString(36)}`);
  const pairs: Record<string, string> = {};
  const pairItems: Record<string, string> = {};
  chosen.forEach((item, i) => {
    pairs[leftIds[i]!] = rightIds[i]!;
    pairItems[leftIds[i]!] = item.id;
  });
  return {
    itemIds: chosen.map((i) => i.id),
    answer: "",
    pairs,
    pairItems,
    explanation: null,
    public: {
      kind: "match",
      mode: "match",
      instruction: `Eşleştir: ${MATCH_SIZE} kelimeyi anlamlarıyla ${MATCH_TIME_SEC} saniyede eşleştir.`,
      timeLimitSec: MATCH_TIME_SEC,
      left: shuffle(
        chosen.map((item, i) => ({ id: leftIds[i]!, text: item.term })),
        rng,
      ),
      right: shuffle(
        chosen.map((item, i) => ({ id: rightIds[i]!, text: item.meaningTr ?? "" })),
        rng,
      ),
    },
  };
}

/**
 * Bölüm soruları: her öğe için bir soru (kelimelerde Çoktan Seçmeli / Harf Dizme
 * dönüşümlü) + ortada bir Eşleştir turu.
 */
export function buildLessonQuestions(items: Item[], pool: Item[], rng: Rng): ServerQuestion[] {
  const playable = items.filter((i) => i.approved && i.meaningTr);
  // Rapordaki gibi her bölüm birkaç modu karıştırır
  const wordModes: WordMode[] = ["mc_en_tr", "scramble", "cloze", "mc_tr_en", "listen"];
  let w = 0;
  const questions = shuffle(playable, rng).map((item) => {
    if (item.type !== "word") return questionForItem(item, pool, rng);
    // Sıradaki moddan başlayarak bu kelimeye uyan ilk modu seç
    const start = w++;
    const mode =
      wordModes.map((_, k) => wordModes[(start + k) % wordModes.length]!).find((m) => fitsMode(item, m)) ??
      "mc_en_tr";
    return questionForItem(item, pool, rng, mode);
  });

  const matchable = uniqueBy(
    shuffle(
      playable.filter((i) => i.type === "word"),
      rng,
    ),
    (i) => norm(i.meaningTr ?? ""),
  );
  if (matchable.length >= MATCH_SIZE) {
    const mid = Math.floor(questions.length / 2);
    questions.splice(mid, 0, matchQuestion(matchable, rng));
  }
  return questions;
}

/** Boss: dünyanın tüm öğelerinden karışık soru (Eşleştir yok). */
export function buildBossQuestions(items: Item[], pool: Item[], count: number, rng: Rng): ServerQuestion[] {
  const playable = sample(
    items.filter((i) => i.approved && i.meaningTr),
    count,
    rng,
  );
  const modes: WordMode[] = ["mc_en_tr", "mc_tr_en", "cloze", "scramble", "listen"];
  return playable.map((item, i) => questionForItem(item, pool, rng, modes[i % modes.length]));
}

// ---------------------------------------------------------------- Kontrol

export type GradeResult = {
  /** Her öğe için doğru/yanlış (Eşleştir'de 6 sonuç) */
  results: { itemId: string; correct: boolean }[];
  /** Kullanıcıya gösterilecek doğru cevap */
  correctAnswer: string;
  /** Eşleştir: leftId -> doğru rightId */
  correctPairs?: Record<string, string>;
};

export function gradeAnswer(q: ServerQuestion, answer: string): GradeResult {
  if (q.public.kind === "match") {
    let given: Record<string, string> = {};
    try {
      const parsed: unknown = JSON.parse(answer);
      if (parsed && typeof parsed === "object") given = parsed as Record<string, string>;
    } catch {
      // geçersiz cevap = hepsi yanlış
    }
    const pairs = q.pairs ?? {};
    return {
      results: Object.keys(pairs).map((leftId) => ({
        itemId: q.pairItems?.[leftId] ?? "",
        correct: given[leftId] === pairs[leftId],
      })),
      correctAnswer: "",
      correctPairs: pairs,
    };
  }

  if (q.public.kind === "card") {
    return { results: [{ itemId: q.itemIds[0]!, correct: answer === "yes" }], correctAnswer: q.answer };
  }
  if (q.public.kind === "type" && q.accept?.length) {
    return { results: [{ itemId: q.itemIds[0]!, correct: q.accept.includes(looseKey(answer)) }], correctAnswer: q.answer };
  }

  const correct =
    q.public.kind === "scramble"
      ? // İngilizce kelime: Türkçe kuralı kullanma ("I" -> "ı" olmasın)
        answer.replace(/\s+/g, "").toLowerCase() === q.answer.toLowerCase()
      : q.public.kind === "type"
        ? normalizeTyped(answer) === normalizeTyped(q.answer)
        : answer === q.answer;
  return {
    results: [{ itemId: q.itemIds[0]!, correct }],
    correctAnswer: q.answer,
  };
}
