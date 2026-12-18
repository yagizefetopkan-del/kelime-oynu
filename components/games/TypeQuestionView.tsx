"use client";

import { useEffect, useRef, useState } from "react";
import type { TypeQuestion } from "@/lib/game/questions";
import { canSpeak, speak } from "./speak";

type Props = {
  question: TypeQuestion;
  disabled: boolean;
  /** null: henüz cevaplanmadı */
  correctAnswer: string | null;
  wasCorrect: boolean | null;
  onAnswer: (answer: string) => void;
};

/** Dinle-Yaz: tarayıcı kelimeyi seslendirir, oyuncu yazar. */
export function TypeQuestionView({ question, disabled, correctAnswer, wasCorrect, onAnswer }: Props) {
  const [value, setValue] = useState("");
  const [voice, setVoice] = useState<boolean | null>(null); // SSR'da bilinmiyor
  const inputRef = useRef<HTMLInputElement>(null);

  // Soru açılınca bir kez seslendir ve yazma alanına odaklan
  useEffect(() => {
    const ok = canSpeak();
    setVoice(ok);
    if (ok) speak(question.speak);
    inputRef.current?.focus();
  }, [question.speak]);

  const submit = () => {
    if (disabled || !value.trim()) return;
    onAnswer(value);
  };

  const replay = (slow: boolean) => {
    speak(question.speak, slow ? 0.6 : 0.9);
    inputRef.current?.focus();
  };

  const answered = correctAnswer !== null;

  return (
    <div className="space-y-6 text-center">
      <p className="text-sm font-medium text-slate-500">{question.instruction}</p>

      {voice === false ? (
        <div className="space-y-1">
          <p className="text-sm text-amber-600 dark:text-amber-400">
            Tarayıcın seslendirmeyi desteklemiyor; Türkçesine bakarak yaz:
          </p>
          <h2 className="text-3xl font-bold">{question.fallbackPrompt}</h2>
        </div>
      ) : (
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => replay(false)}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-600 text-4xl text-white shadow-lg transition hover:bg-indigo-700 active:scale-95"
            aria-label="Tekrar dinle"
            title="Tekrar dinle"
          >
            🔊
          </button>
          <button
            type="button"
            onClick={() => replay(true)}
            className="flex h-20 w-20 items-center justify-center self-center rounded-full bg-slate-100 text-3xl transition hover:bg-slate-200 active:scale-95 dark:bg-slate-800 dark:hover:bg-slate-700"
            aria-label="Yavaş dinle"
            title="Yavaş dinle"
          >
            🐢
          </button>
        </div>
      )}

      {/* Harf sayısı ipucu */}
      <p className="font-mono text-xl tracking-[0.3em] text-slate-400" aria-label={`${question.wordLengths.join(" ve ")} harf`}>
        {question.wordLengths.map((n) => "_".repeat(n)).join("  ")}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="mx-auto flex max-w-md gap-2"
      >
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={disabled}
          lang="en"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={40}
          aria-label="Duyduğun kelime"
          placeholder="Buraya yaz..."
          className={`input text-center text-xl font-semibold ${
            answered
              ? wasCorrect
                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60"
                : "animate-shake border-red-500 bg-red-50 dark:bg-red-950/60"
              : ""
          }`}
        />
        <button type="submit" disabled={disabled || !value.trim()} className="btn-primary shrink-0 whitespace-nowrap">
          Kontrol et
        </button>
      </form>
      {/* Doğru cevap alttaki geri bildirim panelinde gösterilir */}
    </div>
  );
}
