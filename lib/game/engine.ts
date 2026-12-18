import "server-only";

// Oyun motoru: oturum açma, cevap kontrolü, XP, yıldız, kilit ve SRS güncellemesi.
// Tümü SUNUCUDA çalışır; istemci sadece {sessionId, index, answer, responseMs} gönderir.

import { randomUUID } from "node:crypto";
import { getItem, getItems, getLevel, getLevels, getLevelsByCefr, type Item, type Level } from "@/lib/content";
import { getPlayer, savePlayer, trDay, type Player } from "@/lib/players";
import { BOSS_QUESTION_COUNT, passesBoss, starsForAccuracy, unlocksNext, xpForAnswer } from "@/lib/scoring";
import { applyAnswer } from "@/lib/srs";
import { getStore } from "@/lib/store";
import { isWorldOpen, worldIndex, WORLDS } from "@/lib/worlds";
import { newlyEarned, type Badge, type PlayerStats } from "@/lib/badges";
import { ensureContent } from "@/lib/content-store";
import { dueItemIds, learnedCount, REVIEW_ID, REVIEW_LIMIT } from "@/lib/review";
import {
  buildBossQuestions,
  buildLessonQuestions,
  gradeAnswer,
  type PublicQuestion,
  type ServerQuestion,
} from "./questions";
import { isLevelUnlocked, nextLevel, type LevelResults } from "./unlock";
import { looseKey } from "./questions";
import { gameRows, gameSource, HUNT_ITEM_SOURCE, huntData, type HuntRow } from "@/lib/hunt/words";
import { buildHuntRound, HUNT_MODE_TITLES, HUNT_MODES_FOR, isHuntMode, type HuntRoundInput } from "@/lib/hunt/rounds";
import { buildPracticeQuestions, parsePracticeId, PRACTICE_MODES, PRACTICE_PREFIX, practiceLevelLabel } from "./practice";
import {
  buildPlacementQuestions,
  PLACEMENT_ID,
  placementLevel,
  placementScores,
  type PlacementLevelScore,
} from "./placement";

// ---------------------------------------------------------------- Tipler

type AnswerRecord = {
  index: number;
  given: string;
  results: { itemId: string; correct: boolean }[];
  responseMs: number;
  xp: number;
  at: string;
};

export type GameSession = {
  id: string;
  username: string;
  levelId: string;
  isBoss: boolean;
  /** Günlük tekrar oturumu (bölüm sonucu/kilit etkilenmez) */
  isReview?: boolean;
  /** Seviye belirleme testi (XP ve SRS yok; sadece seviye yükseltir) */
  isPlacement?: boolean;
  /** Serbest çalışma (bölüm sonucu/kilit etkilenmez; XP ve tekrar kutuları işler) */
  isPractice?: boolean;
  /** Kelime Avı turu (bölüm sonucu/kilit etkilenmez; XP ve tekrar kutuları işler) */
  isHunt?: boolean;
  /** Kelime Avı: Yaz/Harf'te yanlış deneme sayısı (soru sırasına göre) */
  tries?: Record<number, number>;
  /** Kelime Avı Eşleştir: yanlış eşleştirilmiş sol kimlikler (soru sırasına göre) */
  matchMisses?: Record<number, string[]>;
  questions: ServerQuestion[];
  answers: AnswerRecord[];
  streak: number; // art arda doğru
  xp: number;
  startedAt: string;
  lastEventAt: string;
  finishedAt: string | null;
  result: SessionResult | null;
};

export type Mistake = { term: string; correct: string; given: string };

export type SessionResult = {
  accuracy: number;
  stars: number;
  xp: number;
  correctCount: number;
  answerCount: number;
  passed: boolean;
  isBoss: boolean;
  isReview: boolean;
  isPractice: boolean;
  isHunt: boolean;
  /** Seviye testi sonucu (sadece seviye testinde) */
  placement: { cefr: string; raised: boolean; scores: PlacementLevelScore[] } | null;
  mistakes: Mistake[];
  nextLevelId: string | null;
  nextUnlocked: boolean;
  dailyStreak: number;
  newBadges: Pick<Badge, "id" | "emoji" | "title" | "description">[];
};

export type SessionSummary = {
  id: string;
  username: string;
  displayName: string;
  levelId: string;
  levelTitle: string;
  cefr: string;
  modes: string[];
  startedAt: string;
  finishedAt: string;
  durationSec: number;
  accuracy: number;
  stars: number;
  xp: number;
};

export type AnswerFeedback = {
  correct: boolean;
  /** Eşleştir'de kaç çift doğru */
  correctCount: number;
  total: number;
  correctAnswer: string;
  correctPairs?: Record<string, string>;
  explanation: string | null;
  xpGained: number;
  sessionXp: number;
  streak: number;
  finished: SessionResult | null;
  /** Kelime Avı Yaz/Harf: yanlış ilk deneme; soru bitmedi, bir kez daha denenebilir */
  retry?: boolean;
  /** Yaz: bir harf farkı ("Az kaldı") */
  near?: boolean;
  /** Doğru yazıldı ama ikinci denemede (XP yok, kelime tekrar kutusuna döner) */
  secondTry?: boolean;
  /** Kelime Avı: seçilen şıkkın geldiği satır ("Neden karıştı?" ipucu için) */
  chosenRef?: string | null;
};

// ---------------------------------------------------------------- Anahtarlar

const K = {
  session: (id: string) => `session:${id}`,
  results: (u: string) => `results:${u}`,
  progress: (u: string) => `progress:${u}`,
  userSessions: (u: string) => `sessions:${u}`,
  userAnswers: (u: string) => `answers:${u}`,
  activity: "activity",
};

type ProgressEntry = {
  box: number;
  correctCount: number;
  wrongCount: number;
  nextReviewAt: string;
  lastSeenAt: string;
};
export type ProgressMap = Record<string, ProgressEntry>;

export class GameError extends Error {}

// ---------------------------------------------------------------- Okuma

export async function getLevelResults(username: string): Promise<LevelResults> {
  return (await getStore().get<LevelResults>(K.results(username))) ?? {};
}

export async function getProgress(username: string): Promise<ProgressMap> {
  return (await getStore().get<ProgressMap>(K.progress(username))) ?? {};
}

/** Bugün tekrar edilecek, hâlâ oyunda olan (onaylı) öğeler. */
export async function getDueItemIds(username: string, limit = Number.POSITIVE_INFINITY): Promise<string[]> {
  await ensureContent();
  const progress = await getProgress(username);
  return dueItemIds(progress, new Date(), Number.POSITIVE_INFINITY)
    .filter((id) => getItem(id)?.approved)
    .slice(0, limit);
}

export async function canPlay(username: string, level: Level): Promise<boolean> {
  await ensureContent();
  const [player, results] = await Promise.all([getPlayer(username), getLevelResults(username)]);
  return isLevelUnlocked(
    level,
    getLevelsByCefr(level.cefr),
    results,
    isWorldOpen(level.cefr, player?.currentCefr ?? "A1"),
  );
}

export type AnswerLogEntry = { sessionId: string; at: string; results: { itemId: string; correct: boolean }[] };

/** Oyuncunun son 1000 oturumundaki öğe bazlı cevaplar (yönetim analizi için). */
export async function getAnswerLog(username: string): Promise<AnswerLogEntry[]> {
  return getStore().lrange<AnswerLogEntry>(K.userAnswers(username), 0, 999);
}

/** Tüm oyuncuların son oyunları (en yeni önce, en fazla 500). */
export async function getActivity(limit = 500): Promise<SessionSummary[]> {
  return getStore().lrange<SessionSummary>(K.activity, 0, limit - 1);
}

export async function getSessionHistory(username: string, limit = 500): Promise<SessionSummary[]> {
  return getStore().lrange<SessionSummary>(K.userSessions(username), 0, limit - 1);
}

/** Rozetler ve profil için oyuncu istatistikleri. */
export async function getPlayerStats(username: string): Promise<PlayerStats> {
  await ensureContent();
  const [player, allSessions, progress, results] = await Promise.all([
    getPlayer(username),
    getSessionHistory(username),
    getProgress(username),
    getLevelResults(username),
  ]);
  // Seviye testi "oyun" sayılmaz (rozetler bölüm ve tekrarlarla kazanılır)
  const sessions = allSessions.filter((s) => s.levelId !== PLACEMENT_ID);
  return {
    xp: player?.xp ?? 0,
    bestStreak: Math.max(player?.bestStreak ?? 0, player?.streak ?? 0),
    sessions: sessions.length,
    perfectSessions: sessions.filter((s) => s.stars === 3).length,
    reviewSessions: sessions.filter((s) => s.levelId === REVIEW_ID).length,
    learnedItems: learnedCount(progress),
    bossesPassed: Object.entries(results).filter(([id, r]) => id.endsWith("-boss") && r.passed).length,
  };
}

// ---------------------------------------------------------------- Başlat

export async function startSession(
  username: string,
  levelId: string,
): Promise<{ sessionId: string; questions: PublicQuestion[] }> {
  await ensureContent();
  // Yanlış şıklar dünyaların elle hazırlanmış içeriğinden gelir (Kelime Avı listeleri karışmaz)
  const pool = getItems().filter((i) => i.source !== HUNT_ITEM_SOURCE);
  const isReview = levelId === REVIEW_ID;
  const isPlacement = levelId === PLACEMENT_ID;
  const practice = parsePracticeId(levelId);
  let questions: ServerQuestion[];

  if (practice) {
    // Serbest çalışma: kilit yok, tüm seviyelerden
    questions = buildPracticeQuestions(pool, practice.mode, practice.level, Math.random);
  } else if (isPlacement) {
    questions = buildPlacementQuestions(getLevels(), getItem, pool, Math.random);
  } else if (isReview) {
    // Günlük tekrar: bugün sırası gelen öğeler, her biri için bir soru
    const ids = await getDueItemIds(username, REVIEW_LIMIT);
    const items = ids.map((id) => getItem(id)).filter((i): i is Item => Boolean(i?.approved));
    if (items.length === 0) throw new GameError("Bugün tekrar edilecek kelime yok. Yarın tekrar gel!");
    questions = buildBossQuestions(items, pool, items.length, Math.random);
  } else {
    const level = getLevel(levelId);
    if (!level) throw new GameError("Bölüm bulunamadı.");
    if (!(await canPlay(username, level))) throw new GameError("Bu bölüm henüz kilitli.");
    const items = level.itemIds.map((id) => getItem(id)).filter((i): i is Item => Boolean(i));
    questions = level.isBoss
      ? buildBossQuestions(items, pool, BOSS_QUESTION_COUNT, Math.random)
      : buildLessonQuestions(items, pool, Math.random);
  }
  if (questions.length === 0) throw new GameError("Bu bölümde oynanabilir öğe yok.");

  return createSession(username, levelId, questions, {
    isBoss: !isReview && !isPlacement && Boolean(getLevel(levelId)?.isBoss),
    isReview,
    isPlacement,
    isPractice: Boolean(practice),
  });
}

async function createSession(
  username: string,
  levelId: string,
  questions: ServerQuestion[],
  flags: Pick<GameSession, "isBoss" | "isReview" | "isPlacement" | "isPractice" | "isHunt">,
): Promise<{ sessionId: string; questions: PublicQuestion[] }> {
  const now = new Date().toISOString();
  const session: GameSession = {
    id: randomUUID(),
    username,
    levelId,
    ...flags,
    questions,
    answers: [],
    streak: 0,
    xp: 0,
    startedAt: now,
    lastEventAt: now,
    finishedAt: null,
    result: null,
  };
  await getStore().set(K.session(session.id), session);
  return { sessionId: session.id, questions: questions.map((q) => q.public) };
}

// ---------------------------------------------------------------- Kelime Avı

export const HUNT_PREFIX = "hunt";

/** Kitap, En Sık 3000, Kalıplar + dünyaların kelimeleri (yönetim düzenlemeleriyle). */
export function huntCatalog(): HuntRow[] {
  return [...huntData().rows, ...gameRows(getItems())];
}

function huntLevelId(input: HuntRoundInput): string {
  const scope = input.ids?.length ? "retry" : input.hard ? "hard" : `${input.src}:${input.unit}`;
  return `${HUNT_PREFIX}:${scope}:${input.mode}`;
}

function huntTitle(levelId: string): string {
  const [, a, b, c] = levelId.split(":");
  const mode = (isHuntMode(c) ? HUNT_MODE_TITLES[c] : isHuntMode(b) ? HUNT_MODE_TITLES[b] : "") || "";
  const src = huntData().sources.find((s) => s.id === a) ?? (a === "O" ? gameSource() : undefined);
  const scope =
    a === "retry"
      ? "Yanlışlar"
      : a === "hard"
        ? "Zor kelimeler"
        : `${src?.short ?? a}${b === "all" ? " · Tümü" : b ? ` · ${src?.units.find((u) => u.id === b)?.label.split(" · ")[0] ?? b}` : ""}`;
  return `Kelime Avı · ${scope} · ${mode}`;
}

/** Kelime Avı turu: sorular sunucuda üretilir, puanlama/XP/tekrar kutusu ortak motorda. */
export async function startHuntSession(
  username: string,
  input: HuntRoundInput,
): Promise<{ sessionId: string; questions: PublicQuestion[] }> {
  await ensureContent();
  if (!isHuntMode(input.mode)) throw new GameError("Geçersiz mod.");
  if (!input.ids?.length && !input.hard && !HUNT_MODES_FOR[input.src]?.includes(input.mode)) {
    throw new GameError("Bu bölümde bu mod yok.");
  }
  const progress = await getProgress(username);
  const questions = buildHuntRound(huntCatalog(), input, progress, Math.random);
  if (questions.length === 0) throw new GameError("Bu seçimde bu moda uygun kelime yok.");
  return createSession(username, huntLevelId(input), questions, {
    isBoss: false,
    isReview: false,
    isPlacement: false,
    isPractice: false,
    isHunt: true,
  });
}

/**
 * Kelime Avı Eşleştir: tek bir çift doğru mu? Yanlış eşleştirilen kelime, tahta bitince
 * doğru eşleşse de "yanlış" sayılır (XP yok, tekrar kutusuna döner).
 */
export async function checkHuntPair(
  username: string,
  input: { sessionId: string; index: number; leftId: string; rightId: string },
): Promise<{ correct: boolean; leftRef: string | null; rightRef: string | null }> {
  const store = getStore();
  const session = await store.get<GameSession>(K.session(input.sessionId));
  if (!session || session.username !== username || !session.isHunt) throw new GameError("Oturum bulunamadı.");
  if (session.finishedAt || input.index !== session.answers.length) throw new GameError("Soru sırası geçersiz.");
  const q = session.questions[input.index];
  if (!q || q.public.kind !== "match" || !q.pairs) throw new GameError("Soru bulunamadı.");
  const correct = q.pairs[input.leftId] === input.rightId;
  if (!correct && q.pairs[input.leftId]) {
    const misses = (session.matchMisses ??= {});
    const list = (misses[input.index] ??= []);
    if (!list.includes(input.leftId)) list.push(input.leftId);
    await store.set(K.session(session.id), session);
  }
  return { correct, leftRef: q.pairRefs?.[input.leftId] ?? null, rightRef: q.pairRefs?.[input.rightId] ?? null };
}

/** Yaz'da bir harf farkı var mı ("Az kaldı" için). */
function nearMiss(given: string, accept: string[]): boolean {
  const k = looseKey(given);
  return accept.some((a) => a.length >= 4 && levenshtein1(a, k));
}
function levenshtein1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (let j = 1; j <= b.length; j++) {
    let p = d[0]!;
    d[0] = j;
    for (let i = 1; i <= a.length; i++) {
      const t = d[i]!;
      d[i] = Math.min(d[i]! + 1, d[i - 1]! + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = t;
    }
  }
  return d[a.length]! <= 1;
}

// ---------------------------------------------------------------- Soru gösterildi

/** Cevap süresi (hız bonusu) sunucuda bu andan itibaren ölçülür. */
export async function markQuestionShown(username: string, sessionId: string, index: number): Promise<void> {
  const store = getStore();
  const session = await store.get<GameSession>(K.session(sessionId));
  if (!session || session.username !== username || session.finishedAt) return;
  if (index !== session.answers.length) return;
  session.lastEventAt = new Date().toISOString();
  await store.set(K.session(sessionId), session);
}

// ---------------------------------------------------------------- Cevap

export async function submitAnswer(
  username: string,
  input: { sessionId: string; index: number; answer: string; responseMs: number },
): Promise<AnswerFeedback> {
  await ensureContent();
  const store = getStore();
  const session = await store.get<GameSession>(K.session(input.sessionId));
  if (!session || session.username !== username) throw new GameError("Oturum bulunamadı.");
  if (session.finishedAt) throw new GameError("Bu oturum zaten bitti.");
  if (input.index !== session.answers.length) throw new GameError("Soru sırası geçersiz.");

  const question = session.questions[input.index];
  if (!question) throw new GameError("Soru bulunamadı.");

  const answer = String(input.answer).slice(0, 2000);
  const grade = gradeAnswer(question, answer);
  const kind = question.public.kind;

  // Kelime Avı Yaz/Harf: ilk yanlış denemede soru bitmez, bir hak daha var.
  // İkinci denemede doğru: gösterilir ama XP yok ve kelime tekrar kutusuna döner.
  let secondTry = false;
  if (session.isHunt && (kind === "type" || kind === "scramble")) {
    const tries = session.tries?.[input.index] ?? 0;
    const first = grade.results[0];
    if (first && !first.correct && answer.trim() && tries < 1) {
      (session.tries ??= {})[input.index] = tries + 1;
      await store.set(K.session(session.id), session);
      return {
        correct: false,
        correctCount: 0,
        total: 1,
        correctAnswer: "",
        explanation: null,
        xpGained: 0,
        sessionXp: session.xp,
        streak: session.streak,
        finished: null,
        retry: true,
        near: kind === "type" && nearMiss(answer, question.accept ?? []),
      };
    }
    if (first?.correct && tries > 0) {
      first.correct = false;
      secondTry = true;
    }
  }
  // Kelime Avı Eşleştir: tahtada bir kez yanlış eşleştirilen kelime doğru sayılmaz
  if (session.isHunt && kind === "match") {
    const missed = new Set((session.matchMisses?.[input.index] ?? []).map((l) => question.pairItems?.[l]));
    for (const r of grade.results) if (missed.has(r.itemId)) r.correct = false;
  }
  const chosenRef =
    session.isHunt && question.public.kind === "choice"
      ? (question.optionRefs?.[question.public.options.indexOf(answer)] ?? null)
      : null;

  // Hız bonusu hilesine karşı: istemcinin bildirdiği süre, sunucunun ölçtüğü
  // süreden (ağ payı 1,5 sn) kısa olamaz.
  const now = new Date();
  const serverMs = now.getTime() - new Date(session.lastEventAt).getTime();
  const clientMs = Number.isFinite(input.responseMs) ? Math.max(0, input.responseMs) : serverMs;
  const responseMs = Math.max(clientMs, serverMs - 1500);
  const isMatch = kind === "match";

  let xpGained = 0;
  for (const r of grade.results) {
    // Seviye testinde XP yok (tekrar tekrar girip XP toplanmasın). Kart'ta cevabı
    // oyuncu kendisi verir ("Bildim"), sunucu doğrulayamaz: XP yok, tekrar kutusu işler.
    if (!session.isPlacement && kind !== "card") xpGained += xpForAnswer({
      correct: r.correct,
      // Eşleştir'de hız bonusu yok (zaten süreli)
      responseMs: isMatch ? Number.POSITIVE_INFINITY : responseMs,
      streakBefore: session.streak,
    });
    session.streak = r.correct ? session.streak + 1 : 0;
  }

  session.xp += xpGained;
  session.lastEventAt = now.toISOString();
  session.answers.push({
    index: input.index,
    given: answer,
    results: grade.results,
    responseMs,
    xp: xpGained,
    at: now.toISOString(),
  });

  const finished = session.answers.length === session.questions.length ? await finish(session) : null;
  await store.set(K.session(session.id), session);

  const correctCount = grade.results.filter((r) => r.correct).length;
  return {
    correct: correctCount === grade.results.length,
    correctCount,
    total: grade.results.length,
    correctAnswer: grade.correctAnswer,
    correctPairs: grade.correctPairs,
    explanation: question.explanation,
    xpGained,
    sessionXp: session.xp,
    streak: session.streak,
    finished,
    ...(session.isHunt ? { secondTry, chosenRef } : {}),
  };
}

// ---------------------------------------------------------------- Bitir

function updateDailyStreak(player: Player, today: string): void {
  if (player.lastActiveDate === today) return;
  const yesterday = trDay(new Date(Date.now() - 24 * 60 * 60 * 1000));
  player.streak = player.lastActiveDate === yesterday ? player.streak + 1 : 1;
  player.bestStreak = Math.max(player.bestStreak ?? 0, player.streak);
  player.lastActiveDate = today;
}

function mistakeText(q: ServerQuestion, given: string, itemId: string): Mistake {
  const item = getItem(itemId);
  if (q.public.kind === "match") {
    return { term: item?.term ?? itemId, correct: item?.meaningTr ?? "", given: "eşleştirme hatalı" };
  }
  return { term: item?.term ?? itemId, correct: q.answer, given: given || "(boş)" };
}

async function finish(session: GameSession): Promise<SessionResult> {
  const store = getStore();
  const isReview = Boolean(session.isReview);
  const isPlacement = Boolean(session.isPlacement);
  const practice = session.isPractice ? parsePracticeId(session.levelId) : null;
  const isHunt = Boolean(session.isHunt);
  const level = isReview || isPlacement || practice || isHunt ? null : getLevel(session.levelId)!;
  const now = new Date();
  const statsBefore = await getPlayerStats(session.username);

  const all = session.answers.flatMap((a) => a.results);
  const correctCount = all.filter((r) => r.correct).length;
  const accuracy = all.length ? correctCount / all.length : 0;
  const stars = starsForAccuracy(accuracy);
  const passed = !level ? true : session.isBoss ? passesBoss(accuracy) : unlocksNext(stars);

  // 1) Bölüm sonucu (en iyi skor saklanır; tekrar oturumunda yok)
  const results = await getLevelResults(session.username);
  if (level) {
    const prev = results[level.id];
    results[level.id] = {
      stars: Math.max(prev?.stars ?? 0, stars),
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
      plays: (prev?.plays ?? 0) + 1,
      passed: Boolean(prev?.passed) || passed,
      lastPlayedAt: now.toISOString(),
    };
    await store.set(K.results(session.username), results);
  }

  // 2) SRS (Leitner) ilerlemesi. Bir öğe oturumda birden çok kez sorulabilir
  // (ör. Çoktan Seçmeli + Eşleştir); hepsi doğruysa "doğru" sayılır, kutu bir kez değişir.
  const perItem = new Map<string, boolean>();
  for (const r of all) {
    if (r.itemId) perItem.set(r.itemId, (perItem.get(r.itemId) ?? true) && r.correct);
  }
  const progress = await getProgress(session.username);
  // Seviye testi öğrenme değil ölçmedir: tekrar kutularına dokunmaz
  if (isPlacement) perItem.clear();
  for (const [itemId, correct] of perItem) {
    const p = progress[itemId];
    const next = applyAnswer(
      p ? { box: p.box, correctCount: p.correctCount, wrongCount: p.wrongCount } : null,
      correct,
      now,
    );
    progress[itemId] = {
      box: next.box,
      correctCount: next.correctCount,
      wrongCount: next.wrongCount,
      nextReviewAt: next.nextReviewAt.toISOString(),
      lastSeenAt: next.lastSeenAt.toISOString(),
    };
  }
  if (!isPlacement) await store.set(K.progress(session.username), progress);

  // 3) Oyuncu: XP, günlük seri; Boss geçildiyse ya da seviye testi daha yüksek
  // çıktıysa seviye yükselir (asla düşmez)
  const player = await getPlayer(session.username);
  let placement: SessionResult["placement"] = null;
  if (player) {
    player.xp += session.xp;
    updateDailyStreak(player, trDay(now));
    if (level && session.isBoss && passed) {
      const nextWorld = WORLDS[worldIndex(level.cefr) + 1];
      if (nextWorld && worldIndex(level.cefr) >= worldIndex(player.currentCefr)) player.currentCefr = nextWorld.cefr;
    }
    if (isPlacement) {
      const scores = placementScores(all, (id) => getItem(id)?.cefr);
      const cefr = placementLevel(scores);
      const raised = worldIndex(cefr) > worldIndex(player.currentCefr);
      if (raised) player.currentCefr = cefr;
      placement = { cefr, raised, scores };
    }
    await savePlayer(player);
  }

  // 4) Yanlışlar
  const mistakes: Mistake[] = [];
  for (const a of session.answers) {
    const q = session.questions[a.index]!;
    for (const r of a.results) if (!r.correct) mistakes.push(mistakeText(q, a.given, r.itemId));
  }

  // 5) Kayıtlar (profil ve yönetim paneli için)
  const summary: SessionSummary = {
    id: session.id,
    username: session.username,
    displayName: player?.displayName ?? session.username,
    levelId: level?.id ?? (isHunt ? HUNT_PREFIX : practice ? PRACTICE_PREFIX : isPlacement ? PLACEMENT_ID : REVIEW_ID),
    levelTitle:
      level?.title ??
      (isHunt
        ? huntTitle(session.levelId)
        : practice
        ? `Serbest Çalışma · ${PRACTICE_MODES.find((m) => m.id === practice.mode)?.title ?? ""} · ${practiceLevelLabel(practice.level)}`
        : isPlacement
          ? "Seviye Testi"
          : "Günlük Tekrar"),
    cefr: level?.cefr ?? player?.currentCefr ?? "A1",
    modes: Array.from(new Set(session.questions.map((q) => q.public.mode))),
    startedAt: session.startedAt,
    finishedAt: now.toISOString(),
    durationSec: Math.round((now.getTime() - new Date(session.startedAt).getTime()) / 1000),
    accuracy,
    stars,
    xp: session.xp,
  };
  await store.lpush(K.userSessions(session.username), summary, 500);
  await store.lpush(K.activity, summary, 500);
  await store.lpush(
    K.userAnswers(session.username),
    { sessionId: session.id, at: now.toISOString(), results: all },
    1000,
  );

  // 6) Yeni rozetler
  const newBadges = newlyEarned(statsBefore, await getPlayerStats(session.username)).map(
    ({ id, emoji, title, description }) => ({ id, emoji, title, description }),
  );

  // Sonraki bölüm: dünyadaki sıradaki; Boss geçildiyse sonraki dünyanın ilk bölümü
  const playerCefr = player?.currentCefr ?? "A1";
  let next = level ? nextLevel(level, getLevelsByCefr(level.cefr)) : null;
  if (level?.isBoss && passed) {
    const nextWorld = WORLDS[worldIndex(level.cefr) + 1];
    next = nextWorld ? (getLevelsByCefr(nextWorld.cefr)[0] ?? null) : null;
  }
  const nextUnlocked = next
    ? isLevelUnlocked(next, getLevelsByCefr(next.cefr), results, isWorldOpen(next.cefr, playerCefr))
    : false;
  const result: SessionResult = {
    accuracy,
    stars,
    xp: session.xp,
    correctCount,
    answerCount: all.length,
    passed,
    isBoss: session.isBoss,
    isReview,
    isPractice: Boolean(practice),
    isHunt,
    placement,
    mistakes,
    nextLevelId: next?.id ?? null,
    nextUnlocked,
    dailyStreak: player?.streak ?? 0,
    newBadges,
  };
  session.finishedAt = now.toISOString();
  session.result = result;
  return result;
}
