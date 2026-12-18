"use client";

import { useEffect } from "react";
import type { ChoiceQuestion } from "@/lib/game/questions";
import { speak } from "./speak";

type Props = {
  question: ChoiceQuestion;
  disabled: boolean;
  given: string | null;
  correctAnswer: string | null;
  onAnswer: (answer: string) => void;
};

export function ChoiceQuestionView({ question, disabled, given, correctAnswer, onAnswer }: Props) {
  // Klavye: 1-4 ile seçim
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      const option = question.options[n - 1];
      if (option) onAnswer(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, question, onAnswer]);

  const isSentence = question.mode === "sentence" || question.mode === "cloze";
  const promptIsEnglish = Boolean(question.speak) || question.mode === "cloze";
  // Seçenekler İngilizce mi? (Türkçe -> İngilizce, kalıp, cümle, boşluk doldurma)
  const optionsEnglish = ["mc_tr_en", "pattern", "sentence", "cloze"].includes(question.mode);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="mb-3 text-sm font-medium text-slate-500">{question.instruction}</p>
        <div className="flex items-center justify-center gap-3">
          <h2
            lang={promptIsEnglish ? "en" : "tr"}
            className={`font-bold ${isSentence ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"}`}
          >
            {question.prompt}
          </h2>
          {question.speak && (
            <button
              type="button"
              onClick={() => speak(question.speak!)}
              className="rounded-full p-2 text-2xl hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Dinle"
              title="Dinle"
            >
              🔊
            </button>
          )}
        </div>
        {question.hint && <p className="mt-2 text-sm text-slate-500">({question.hint})</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {question.options.map((option, i) => {
          const isCorrect = correctAnswer !== null && option === correctAnswer;
          const isWrongPick = correctAnswer !== null && option === given && !isCorrect;
          const state = isCorrect
            ? "border-emerald-500 bg-emerald-50 text-emerald-800 animate-pop dark:bg-emerald-950/60 dark:text-emerald-200"
            : isWrongPick
              ? "border-red-500 bg-red-50 text-red-800 animate-shake dark:bg-red-950/60 dark:text-red-200"
              : "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800";
          return (
            <button
              key={option}
              type="button"
              disabled={disabled}
              onClick={() => onAnswer(option)}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-medium transition active:scale-[0.98] disabled:cursor-default ${state}`}
            >
              <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500 sm:flex dark:bg-slate-800">
                {i + 1}
              </span>
              <span lang={optionsEnglish ? "en" : "tr"}>{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
