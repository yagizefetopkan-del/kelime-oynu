// Kelime Avı turları: sorular SUNUCUDA üretilir; doğru cevaplar oturumda saklanır,
// tarayıcıya yalnızca PublicQuestion gider. Puanlama ana oyunun motorundadır
// (lib/game/engine.ts), XP ve tekrar kutusu ortak işler.

import type { ServerQuestion } from "@/lib/game/questions";
import { looseKey } from "@/lib/game/questions";
import type { Rng } from "@/lib/game/random";
import type { HuntRow } from "./words";

export const HUNT_MODES = ["sec", "harf", "cumle", "es", "kart", "yaz", "edat"] as const;
export type HuntMode = (typeof HUNT_MODES)[number];
export type HuntDir = "en" | "tr" | "mix";

export const HUNT_MODES_FOR: Record<string, HuntMode[]> = {
  B: ["sec", "harf", "es", "kart", "yaz", "edat"],
  F: ["sec", "harf", "es", "kart", "yaz"],
  K: ["sec", "cumle", "es", "kart", "yaz"],
  O: ["sec", "harf", "cumle", "es", "kart", "yaz"],
  S: ["sec", "cumle", "es", "kart", "yaz"],
};
export const HUNT_MODE_TITLES: Record<HuntMode, string> = {
  sec: "Seç",
  harf: "Harf Birleştir",
  cumle: "Cümle",
  es: "Eşleştir",
  kart: "Kart",
  yaz: "Yaz",
  edat: "Edat",
};

export const ROUND_SIZE = 10;
export const MATCH_WORDS = 15;
const BOARD_SIZE = 5;
const MAX_BOARDS = 3;

/** Satırın oyunda kullanılan hâli (istemcideki prep() ile aynı türetmeler). */
export type HuntWord = {
  id: string;
  src: string;
  unit: string;
  en: string;
  pos: string;
  pg: string;
  tr: string;
  exEn: string;
  exTr: string;
  wrongs: string[];
  itemId: string;
  c: string;
  ck: string;
  ts: string[];
  acc: string[];
  prim: string;
  say: string;
  ep: string;
  eq: string;
  yz: boolean;
  hf: boolean;
  cz: boolean;
};

const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const core = (en: string) =>
  en
    .replace(/[¹²]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/…|\.\.\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
const tset = (tr: string) =>
  tr
    .replace(/\([^)]*\)/g, " ")
    .split(/[,/;:]/)
    .map((x) =>
      fold(x)
        .replace(/[^a-z0-9 ]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
/** İki Türkçe anlam listesi örtüşüyor mu (eş anlamlılar aynı soruda şık olmasın). */
export const overlaps = (a: string[], b: string[]) =>
  a.some((x) => b.some((y) => x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)));

function slashV(s: string): string[] {
  const t = s.trim().split(/\s+/);
  const i = t.indexOf("/");
  if (i < 1 || i >= t.length - 1) return [];
  const a = [...t.slice(0, i), ...t.slice(i + 2)].join(" ");
  const c = [...t.slice(0, i - 1), ...t.slice(i + 1)].join(" ");
  return [a, c, ...slashV(a), ...slashV(c)];
}
/** "a/an", "(also …)", "(sth)" gibi sözlük başlıklarının kabul edilebilir yazımları. */
function variants(en: string): string[] {
  const b0 = en.replace(/[¹²]/g, "").replace(/…|\.\.\./g, " ");
  const al = b0.match(/\(also ([^)]+)\)/);
  const b = b0.replace(/\(also [^)]+\)/, " ");
  const out: string[] = [];
  for (const s of [b.replace(/\([^)]*\)/g, " "), b.replace(/[()]/g, " ")]) out.push(s, ...slashV(s));
  if (al?.[1]) out.push(al[1]);
  return out.map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
}

export const PREPS = ["of", "about", "with", "in", "on", "to", "from", "for", "at"];
const EDAT_SKIP = new Set(["get on (sth)", "get to", "bring about"]);
/** "excited (about sth)" → { p: "about", q: "excited ___ (sth)" } */
export function edatOf(en: string): { p: string; q: string } | null {
  const e = en.replace(/[¹²]/g, "").trim();
  if (EDAT_SKIP.has(e) || /^\(a\)/.test(e)) return null;
  let m = e.match(/^(.*?\S)\s*\(((?:sb|sth) )?(of|about|with|in|on|to|from|for|at|against)\b([^)]*)\)(.*)$/);
  if (m && !/^\s*\//.test(m[4] ?? "")) {
    const p = m[3]!;
    const hd = m[1]!.trim();
    const pre = (m[2] ?? "").trim();
    const rest = (m[4] ?? "").trim().replace(new RegExp(`\\b${p}\\b`, "g"), "___");
    const tail = (m[5] ?? "").trim();
    return { p, q: hd + (pre ? ` (${pre})` : "") + " ___" + (rest ? ` (${rest})` : "") + (tail ? ` ${tail}` : "") };
  }
  m = e.match(/^(.*\S)\s+(of|about|with|in|on|to|from|for|at|against)(\s*\([^)]*\))?$/);
  if (m && !/[()]/.test(m[1]!) && !((m[2] === "on" || m[2] === "in") && !m[3])) {
    return { p: m[2]!, q: `${m[1]} ___${m[3] ? ` ${m[3].trim()}` : ""}` };
  }
  return null;
}

export function toWord(r: HuntRow): HuntWord {
  const [id, src, unit, en, pos, tr, exEn, exTr, wrongs, itemId] = r;
  const ed = src === "B" ? edatOf(en) : null;
  const c = core(en);
  const vs = variants(en);
  const prim = (vs.find((s) => !s.includes("/")) ?? vs[0] ?? c).replace(/[,.?!]+$/, "").trim();
  return {
    id,
    src,
    unit,
    en,
    pos,
    pg: pos === "n pl" ? "n" : pos,
    tr,
    exEn,
    exTr,
    wrongs,
    itemId,
    c,
    ck: looseKey(c),
    ts: tset(tr),
    acc: [...new Set(vs.map(looseKey))].filter(Boolean),
    prim,
    say: en
      .replace(/[¹²]/g, "")
      .replace(/\([^)]*\)/g, " ")
      .replace(/(…|\.\.\.)(?=\s*[a-z])/gi, " something ")
      .replace(/…|\.\.\./g, " ")
      .replace(/\s*\/\s*/g, ", ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[,.]+$/, ""),
    ep: ed?.p ?? "",
    eq: ed?.q ?? "",
    yz: prim.length <= 24 && !/…|\.\.\./.test(en),
    hf: /^[a-z]{3,12}$/i.test(prim),
    cz: Boolean(exEn) && exEn.toLowerCase().includes(en.toLowerCase()),
  };
}

const shuffle = <T>(a: T[], rng: Rng): T[] => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
};

/** Tekrar kutusuna göre ağırlık: yeni 3, Kutu 1 (tekrar) 6, Kutu 2 3, Kutu 3–4 1,5, Kutu 5 0,4 */
export function weightOf(box: number | undefined): number {
  if (!box) return 3;
  return box === 1 ? 6 : box === 2 ? 3 : box >= 5 ? 0.4 : 1.5;
}

/** Ağırlıklı rastgele seçim; aynı öğe (ör. iki kitapta da geçen kelime) bir turda bir kez. */
export function pickWords(pool: HuntWord[], n: number, boxOf: (itemId: string) => number | undefined, rng: Rng): HuntWord[] {
  const keyed = pool
    .map((w) => ({ w, k: rng() ** (1 / weightOf(boxOf(w.itemId))) }))
    .sort((a, b) => b.k - a.k);
  const out: HuntWord[] = [];
  const seen = new Set<string>();
  for (const { w } of keyed) {
    if (out.length >= n) break;
    if (seen.has(w.itemId)) continue;
    seen.add(w.itemId);
    out.push(w);
  }
  return out;
}

/** Yanlış şıklar: aynı ünite ve tür öncelikli; anlamı örtüşen ya da aynı kelime olanlar elenir. */
export function wrongsFor(w: HuntWord, all: HuntWord[], n: number, rng: Rng): HuntWord[] {
  const out: HuntWord[] = [];
  const fine = (x: HuntWord) =>
    x.id !== w.id &&
    x.itemId !== w.itemId &&
    x.ck !== w.ck &&
    !overlaps(x.ts, w.ts) &&
    looseKey(x.tr) !== looseKey(w.tr) &&
    out.every((o) => o.ck !== x.ck && !overlaps(o.ts, x.ts) && looseKey(o.tr) !== looseKey(x.tr));
  const same = all.filter((x) => x.src === w.src);
  for (const t of [
    (x: HuntWord) => x.unit === w.unit && x.pg === w.pg,
    (x: HuntWord) => x.unit === w.unit,
    (x: HuntWord) => x.pg === w.pg,
    () => true,
  ]) {
    for (const x of shuffle(same.filter(t), rng)) {
      if (out.length >= n) return out;
      if (fine(x)) out.push(x);
    }
  }
  return out;
}

/** Eşleştir tahtaları: en fazla 3 tahta × 5 çift, aynı tahtada anlamı örtüşen kelime yok. */
export function boardsOf(items: HuntWord[]): HuntWord[][] {
  const bs: HuntWord[][] = [];
  for (const w of items) {
    let b = bs.find((b) => b.length < BOARD_SIZE && b.every((o) => o.ck !== w.ck && !overlaps(o.ts, w.ts)));
    if (!b) {
      if (bs.length >= MAX_BOARDS) continue;
      b = [];
      bs.push(b);
    }
    b.push(w);
  }
  return bs.filter((b) => b.length >= 2);
}

export const fitsHuntMode = (w: HuntWord, mode: HuntMode) =>
  mode === "yaz" ? w.yz : mode === "edat" ? Boolean(w.ep) : mode === "harf" ? w.hf : mode === "cumle" ? w.cz : true;

const maskOf = (s: string) => [...s].map((c) => (/[a-z]/i.test(c) ? "_" : c)).join("");

function scramble(word: string, rng: Rng): string[] {
  const letters = word.split("");
  for (let i = 0; i < 10; i++) {
    const s = shuffle(letters, rng);
    if (s.join("") !== word) return s;
  }
  return [...letters].reverse();
}

/** Bir kelime için seçilen modda tek soru. */
export function huntQuestion(w: HuntWord, mode: Exclude<HuntMode, "es">, dir: "en" | "tr", all: HuntWord[], rng: Rng): ServerQuestion {
  const base = { itemIds: [w.itemId], explanation: null };
  switch (mode) {
    case "sec": {
      const opts = shuffle([w, ...wrongsFor(w, all, 3, rng)], rng);
      const en = dir === "en";
      return {
        ...base,
        answer: en ? w.tr : w.en,
        optionRefs: opts.map((o) => o.id),
        public: {
          kind: "choice",
          mode: en ? "mc_en_tr" : "mc_tr_en",
          ref: w.id,
          instruction: en ? "Türkçesi hangisi?" : "İngilizcesi hangisi?",
          prompt: en ? w.en : w.tr,
          speak: en ? w.say : null,
          options: opts.map((o) => (en ? o.tr : o.en)),
        },
      };
    }
    case "cumle": {
      const i = w.exEn.toLowerCase().indexOf(w.en.toLowerCase());
      const sentence = `${w.exEn.slice(0, i)}_____${w.exEn.slice(i + w.en.length)}`;
      let opts: { text: string; ref: string | null }[];
      if (w.wrongs.length >= 3) {
        opts = [{ text: w.en, ref: w.id }, ...shuffle(w.wrongs, rng).slice(0, 3).map((t) => ({ text: t, ref: null }))];
      } else {
        const others = shuffle(
          all.filter((x) => x.src === w.src && x.unit === w.unit && x.id !== w.id && x.cz && x.ck !== w.ck && !overlaps(x.ts, w.ts)),
          rng,
        );
        const seen = new Set([w.en.toLowerCase()]);
        opts = [{ text: w.en, ref: w.id }];
        for (const x of others) {
          if (opts.length >= 4) break;
          if (seen.has(x.en.toLowerCase())) continue;
          seen.add(x.en.toLowerCase());
          opts.push({ text: x.en, ref: x.id });
        }
      }
      opts = shuffle(opts, rng);
      return {
        ...base,
        answer: w.en,
        optionRefs: opts.map((o) => o.ref),
        public: {
          kind: "choice",
          mode: "cloze",
          ref: w.id,
          instruction:
            w.src === "S" ? "Ne cevap verirsin?" : w.src === "K" ? "Boşluğa hangi kalıp gelir?" : "Boşluğa hangi kelime gelir?",
          prompt: sentence,
          speak: null,
          hint: w.exTr,
          options: opts.map((o) => o.text),
        },
      };
    }
    case "edat":
      return {
        ...base,
        answer: w.ep,
        public: {
          kind: "choice",
          mode: "prep",
          ref: w.id,
          instruction: "Boşluğa hangi edat gelir?",
          prompt: w.eq,
          speak: null,
          hint: w.tr,
          options: shuffle([w.ep, ...shuffle(PREPS.filter((x) => x !== w.ep), rng).slice(0, 3)], rng),
        },
      };
    case "harf": {
      const word = w.prim.toLowerCase();
      return {
        ...base,
        answer: word,
        public: {
          kind: "scramble",
          mode: "scramble",
          ref: w.id,
          instruction: `Harfleri sırala (${word.length} harf)`,
          prompt: w.tr,
          letters: scramble(word, rng),
        },
      };
    }
    case "yaz": {
      // Aynı listede anlamı örtüşen başka kelime de doğru sayılır (ör. "big" / "large")
      const alt = all.filter((x) => x.src === w.src && x.itemId !== w.itemId && overlaps(x.ts, w.ts)).flatMap((x) => x.acc);
      return {
        ...base,
        answer: w.prim,
        accept: [...new Set([...w.acc, ...alt])],
        public: {
          kind: "type",
          mode: "write",
          ref: w.id,
          instruction: "İngilizcesini yaz",
          speak: "",
          wordLengths: w.prim.split(" ").map((p) => p.length),
          fallbackPrompt: w.tr,
          mask: maskOf(w.prim),
          firstLetter: w.prim.match(/[a-z]/i)?.[0] ?? "",
        },
      };
    }
    case "kart":
      return {
        ...base,
        answer: dir === "en" ? w.tr : w.en,
        public: {
          kind: "card",
          mode: "card",
          ref: w.id,
          instruction: "Bildin mi?",
          front: dir === "en" ? w.en : w.tr,
          back: dir === "en" ? w.tr : w.en,
          speak: w.say,
          example: w.exEn || null,
        },
      };
  }
}

/** Eşleştir tahtası: soldaki İngilizce, sağdaki Türkçe; çiftler sunucuda. */
export function huntMatch(board: HuntWord[], rng: Rng): ServerQuestion {
  const leftIds = board.map((_, i) => `L${i}`);
  const rightIds = board.map(() => `R${Math.floor(rng() * 1e9).toString(36)}`);
  const pairs: Record<string, string> = {};
  const pairItems: Record<string, string> = {};
  const pairRefs: Record<string, string> = {};
  board.forEach((w, i) => {
    pairs[leftIds[i]!] = rightIds[i]!;
    pairItems[leftIds[i]!] = w.itemId;
    pairRefs[leftIds[i]!] = w.id;
    pairRefs[rightIds[i]!] = w.id;
  });
  return {
    itemIds: board.map((w) => w.itemId),
    answer: "",
    pairs,
    pairItems,
    pairRefs,
    explanation: null,
    public: {
      kind: "match",
      mode: "match",
      instruction: "Soldaki İngilizceyi sağdaki Türkçesiyle eşleştir.",
      timeLimitSec: 0,
      left: shuffle(
        board.map((w, i) => ({ id: leftIds[i]!, text: w.en })),
        rng,
      ),
      right: shuffle(
        board.map((w, i) => ({ id: rightIds[i]!, text: w.tr })),
        rng,
      ),
    },
  };
}

export type HuntRoundInput = {
  src: string;
  unit: string;
  mode: HuntMode;
  dir: HuntDir;
  /** "Yanlışları tekrar et": bu satırlar sorulur */
  ids?: string[];
  /** "Zor kelimelerim": yanlış yapılmış ve ezberlenmemiş öğeler */
  hard?: boolean;
};

export type ProgressLite = Record<string, { box: number; wrongCount: number }>;

/** Bir turun soruları. Uygun kelime yoksa boş dizi. */
export function buildHuntRound(rows: HuntRow[], input: HuntRoundInput, progress: ProgressLite, rng: Rng): ServerQuestion[] {
  const all = rows.map(toWord);
  const byId = new Map(all.map((w) => [w.id, w]));
  let pool: HuntWord[];
  if (input.ids?.length) {
    pool = input.ids.slice(0, 20).flatMap((id) => byId.get(id) ?? []);
  } else if (input.hard) {
    pool = all.filter((w) => {
      const p = progress[w.itemId];
      return p && p.wrongCount > 0 && p.box < 5;
    });
  } else {
    pool = all.filter((w) => w.src === input.src && (input.unit === "all" || w.unit === input.unit));
  }
  pool = pool.filter((w) => fitsHuntMode(w, input.mode));
  const boxOf = (id: string) => progress[id]?.box;

  if (input.mode === "es") return boardsOf(pickWords(pool, MATCH_WORDS, boxOf, rng)).map((b) => huntMatch(b, rng));

  const mode = input.mode;
  return pickWords(pool, ROUND_SIZE, boxOf, rng).map((w) => {
    const dir = input.dir === "mix" ? (rng() < 0.5 ? "en" : "tr") : input.dir;
    return huntQuestion(w, mode, dir, all, rng);
  });
}

export function isHuntMode(m: unknown): m is HuntMode {
  return typeof m === "string" && (HUNT_MODES as readonly string[]).includes(m);
}
