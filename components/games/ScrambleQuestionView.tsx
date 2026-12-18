"use client";

import { useEffect, useState } from "react";
import type { ScrambleQuestion } from "@/lib/game/questions";

type Props = {
  question: ScrambleQuestion;
  disabled: boolean;
  correctAnswer: string | null;
  wasCorrect: boolean | null;
  onAnswer: (answer: string) => void;
};

export function ScrambleQuestionView({ question, disabled, correctAnswer, wasCorrect, onAnswer }: Props) {
  // picked: harf havuzundaki indekslerin seçilme sırası
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => setPicked([]), [question]);

  const answer = picked.map((i) => question.letters[i]).join("");
  const full = picked.length === question.letters.length;

  // Klavye ile yazma, Backspace ile silme, Enter ile kontrol
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Backspace") {
        setPicked((p) => p.slice(0, -1));
      } else if (e.key === "Enter" && full) {
        onAnswer(answer);
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        const letter = e.key.toLowerCase();
        setPicked((p) => {
          const idx = question.letters.findIndex((l, i) => l === letter && !p.includes(i));
          return idx === -1 ? p : [...p, idx];
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, full, answer, question, onAnswer]);

  const slotColor =
    wasCorrect === null
      ? "border-indigo-300 bg-white dark:border-indigo-700 dark:bg-slate-900"
      : wasCorrect
        ? "border-emerald-500 bg-emerald-50 animate-pop dark:bg-emerald-950/60"
        : "border-red-500 bg-red-50 animate-shake dark:bg-red-950/60";

  return (
    <div className="space-y-6 text-center">
      <div>
        <p className="mb-3 text-sm font-medium text-slate-500">{question.instruction}</p>
        <h2 className="text-3xl font-bold">{question.prompt}</h2>
      </div>

      {/* Cevap kutucukları — lang="en": büyük harfte "i" -> "I" olsun ("İ" değil) */}
      <div lang="en" className="flex flex-wrap justify-center gap-2">
        {question.letters.map((_, slot) => {
          const letterIdx = picked[slot];
          return (
            <button
              key={slot}
              type="button"
              disabled={disabled || letterIdx === undefined}
              onClick={() => setPicked((p) => p.filter((_, s) => s !== slot))}
              className={`flex h-14 w-12 items-center justify-center rounded-xl border-2 text-2xl font-bold uppercase ${slotColor}`}
            >
              {letterIdx !== undefined ? question.letters[letterIdx] : ""}
            </button>
          );
        })}
      </div>

      {wasCorrect === false && correctAnswer && (
        <p className="text-lg">
          Doğrusu:{" "}
          <b lang="en" className="uppercase tracking-widest">
            {correctAnswer}
          </b>
        </p>
      )}

      {/* Harf havuzu */}
      {!disabled && (
        <>
          <div lang="en" className="flex flex-wrap justify-center gap-2">
            {question.letters.map((letter, i) => (
              <button
                key={i}
                type="button"
                disabled={picked.includes(i)}
                onClick={() => setPicked((p) => [...p, i])}
                className="flex h-14 w-12 items-center justify-center rounded-xl bg-indigo-600 text-2xl font-bold uppercase text-white shadow transition active:scale-95 disabled:opacity-20"
              >
                {letter}
              </button>
            ))}
          </div>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setPicked((p) => p.slice(0, -1))}
              disabled={picked.length === 0}
            >
              ⌫ Sil
            </button>
            <button type="button" className="btn-primary" disabled={!full} onClick={() => onAnswer(answer)}>
              Kontrol et
            </button>
          </div>
        </>
      )}
    </div>
  );
}
