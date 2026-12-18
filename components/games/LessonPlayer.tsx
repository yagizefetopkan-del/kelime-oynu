"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { answerQuestion, questionShown, startLesson } from "@/app/(game)/lesson/actions";
import type { AnswerFeedback, SessionResult } from "@/lib/game/engine";
import type { PublicQuestion } from "@/lib/game/questions";
import { ChoiceQuestionView } from "./ChoiceQuestionView";
import { MatchQuestionView } from "./MatchQuestionView";
import { ResultScreen, Stars } from "./ResultScreen";
import { ScrambleQuestionView } from "./ScrambleQuestionView";
import { TypeQuestionView } from "./TypeQuestionView";

type Props = {
  levelId: string;
  title: string;
  cefr: string;
  isBoss: boolean;
  isReview?: boolean;
  isPlacement?: boolean;
  bestStars: number;
  preview: { term: string; meaning: string }[];
  /** Giriş ekranında başlığın altında gösterilen bilgi */
  info: string | null;
  /** Başlığın üstündeki küçük satır (verilmezse seviye ve bölüm türü) */
  kicker?: string;
  /** Giriş ekranındaki geri bağlantısı */
  back?: { href: string; label: string };
  /**
   * Oynanacak bir şey yoksa giriş ekranı yerine gösterilir. (Tekrar sayfası bitişte
   * yenilenince bileşen yerinde kalsın ve sonuç ekranı kaybolmasın diye burada.)
   */
  emptyState?: { title: string; text: string } | null;
};

type Phase = "intro" | "playing" | "result";

export function LessonPlayer({
  levelId,
  title,
  cefr,
  isBoss,
  isReview = false,
  isPlacement = false,
  bestStars,
  preview,
  info,
  kicker,
  back = { href: "/", label: "← Haritaya dön" },
  emptyState = null,
}: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("intro");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sessionId, setSessionId] = useState("");
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [given, setGiven] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [sessionXp, setSessionXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [result, setResult] = useState<SessionResult | null>(null);
  const shownAt = useRef(0);

  const start = async () => {
    setLoading(true);
    setError(null);
    const res = await startLesson(levelId);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSessionId(res.sessionId);
    setQuestions(res.questions);
    setIndex(0);
    setGiven(null);
    setFeedback(null);
    setSessionXp(0);
    setStreak(0);
    setResult(null);
    setPhase("playing");
    shownAt.current = Date.now();
  };

  const onAnswer = useCallback(
    async (answer: string) => {
      if (loading || feedback) return;
      setGiven(answer);
      setLoading(true);
      const res = await answerQuestion({
        sessionId,
        index,
        answer,
        responseMs: Date.now() - shownAt.current,
      });
      setLoading(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setFeedback(res);
      setSessionXp(res.sessionXp);
      setStreak(res.streak);
    },
    [loading, feedback, sessionId, index],
  );

  const next = useCallback(() => {
    if (!feedback) return;
    if (feedback.finished) {
      setResult(feedback.finished);
      setPhase("result");
      router.refresh(); // başlıktaki XP'yi güncelle
      return;
    }
    const nextIndex = index + 1;
    setIndex(nextIndex);
    setGiven(null);
    setFeedback(null);
    shownAt.current = Date.now();
    void questionShown(sessionId, nextIndex);
  }, [feedback, index, router, sessionId]);

  // Enter ile devam
  useEffect(() => {
    if (!feedback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [feedback, next]);

  // ---------------------------------------------------------------- Boş durum
  if (phase === "intro" && emptyState) {
    return (
      <div className="card mx-auto max-w-md space-y-4 text-center">
        <div className="text-5xl">✅</div>
        <h1 className="text-xl font-bold">{emptyState.title}</h1>
        <p className="text-slate-600 dark:text-slate-400">{emptyState.text}</p>
        <Link href="/" className="btn-primary">
          Haritaya dön
        </Link>
      </div>
    );
  }

  // ---------------------------------------------------------------- Giriş ekranı
  if (phase === "intro") {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <div className="card space-y-4 text-center">
          <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
            {kicker ??
              (isPlacement
                ? "A1 → C1"
                : `${cefr} · ${isReview ? "Aralıklı tekrar" : isBoss ? "Boss Sınavı" : "Bölüm"}`)}
          </p>
          <h1 className="text-3xl font-bold">
            {isPlacement ? "🧭 " : isReview ? "🔁 " : isBoss ? "👑 " : ""}
            {title}
          </h1>
          {bestStars > 0 && (
            <p className="text-sm text-slate-500">
              En iyi sonucun: <Stars count={bestStars} size="text-lg" />
            </p>
          )}
          {info && <p className="text-slate-600 dark:text-slate-400">{info}</p>}
          {error && <p className="alert-error">{error}</p>}
          <button type="button" onClick={start} disabled={loading} className="btn-primary w-full text-lg">
            {loading ? "Hazırlanıyor..." : "Başla"}
          </button>
          <Link href={back.href} className="link text-sm">
            {back.label}
          </Link>
        </div>

        {preview.length > 0 && (
          <div className="card">
            <h2 className="mb-3 font-bold">Bu bölümde öğreneceklerin</h2>
            <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {preview.map((p) => (
                <li key={p.term} className="flex justify-between gap-3 border-b border-slate-100 py-1 dark:border-slate-800">
                  <b>{p.term}</b>
                  <span className="text-right text-slate-500">{p.meaning}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- Sonuç
  if (phase === "result" && result) {
    return <ResultScreen result={result} onReplay={isReview || isPlacement ? null : start} />;
  }

  // ---------------------------------------------------------------- Oyun
  const question = questions[index]!;
  const answered = feedback !== null;
  const progressPct = Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Üst çubuk */}
      <div className="flex items-center gap-3">
        <Link href="/" className="text-2xl text-slate-400 hover:text-slate-600" aria-label="Çık" title="Çık">
          ✕
        </Link>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full rounded-full bg-indigo-500 transition-all duration-500" style={{ width: `${progressPct}%` }} />
        </div>
        <span className="text-sm font-semibold tabular-nums">⭐ {sessionXp}</span>
        {streak >= 2 && (
          <span
            className={`rounded-full px-2 py-0.5 text-sm font-bold ${
              streak >= 5 ? "bg-orange-500 text-white" : "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
            }`}
            title={streak >= 5 ? "Combo ×1,5 XP" : "Art arda doğru"}
          >
            🔥 {streak}
            {streak >= 5 ? " ×1,5" : ""}
          </span>
        )}
      </div>

      <div className="card min-h-80" key={index}>
        {question.kind === "choice" && (
          <ChoiceQuestionView
            question={question}
            disabled={loading || answered}
            given={given}
            correctAnswer={feedback?.correctAnswer ?? null}
            onAnswer={onAnswer}
          />
        )}
        {question.kind === "scramble" && (
          <ScrambleQuestionView
            question={question}
            disabled={loading || answered}
            correctAnswer={feedback?.correctAnswer ?? null}
            wasCorrect={feedback ? feedback.correct : null}
            onAnswer={onAnswer}
          />
        )}
        {question.kind === "type" && (
          <TypeQuestionView
            question={question}
            disabled={loading || answered}
            correctAnswer={feedback?.correctAnswer ?? null}
            wasCorrect={feedback ? feedback.correct : null}
            onAnswer={onAnswer}
          />
        )}
        {question.kind === "match" && (
          <MatchQuestionView
            question={question}
            disabled={loading || answered}
            correctPairs={feedback?.correctPairs ?? null}
            onAnswer={onAnswer}
          />
        )}
      </div>

      {error && <p className="alert-error">{error}</p>}

      {/* Geri bildirim */}
      {feedback && (
        <div
          className={`animate-slide-up flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center ${
            feedback.correct
              ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
              : "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100"
          }`}
        >
          <div className="flex-1">
            <p className="text-lg font-bold">
              {question.kind === "match"
                ? `${feedback.correctCount}/${feedback.total} doğru eşleşme`
                : feedback.correct
                  ? "Doğru! 🎉"
                  : "Yanlış"}
              {feedback.xpGained > 0 && <span className="ml-2 text-base font-semibold">+{feedback.xpGained} XP</span>}
            </p>
            {!feedback.correct && question.kind !== "match" && (
              <p>
                Doğrusu: <b>{feedback.correctAnswer}</b>
              </p>
            )}
            {!feedback.correct && feedback.explanation && <p className="mt-1 text-sm opacity-90">💡 {feedback.explanation}</p>}
          </div>
          <button type="button" onClick={next} autoFocus className="btn-primary sm:w-40">
            {feedback.finished ? "Sonuçlar" : "Devam"}
          </button>
        </div>
      )}
    </div>
  );
}
