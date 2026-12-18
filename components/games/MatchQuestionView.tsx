"use client";

import { useEffect, useRef, useState } from "react";
import type { MatchQuestion } from "@/lib/game/questions";

const PAIR_COLORS = [
  "border-sky-500 bg-sky-50 dark:bg-sky-950/60",
  "border-violet-500 bg-violet-50 dark:bg-violet-950/60",
  "border-amber-500 bg-amber-50 dark:bg-amber-950/60",
  "border-pink-500 bg-pink-50 dark:bg-pink-950/60",
  "border-teal-500 bg-teal-50 dark:bg-teal-950/60",
  "border-orange-500 bg-orange-50 dark:bg-orange-950/60",
];

type Props = {
  question: MatchQuestion;
  disabled: boolean;
  correctPairs: Record<string, string> | null;
  onAnswer: (answer: string) => void;
};

export function MatchQuestionView({ question, disabled, correctPairs, onAnswer }: Props) {
  const [pairs, setPairs] = useState<Record<string, string>>({}); // leftId -> rightId
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(question.timeLimitSec);
  const submitted = useRef(false);

  const submit = (finalPairs: Record<string, string>) => {
    if (submitted.current) return;
    submitted.current = true;
    onAnswer(JSON.stringify(finalPairs));
  };

  // Geri sayım; süre bitince eldeki eşleştirmeler gönderilir
  useEffect(() => {
    if (disabled) return;
    if (secondsLeft <= 0) {
      submit(pairs);
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  });

  const leftOrder = question.left.map((l) => l.id);
  const colorOf = (leftId: string) => PAIR_COLORS[leftOrder.indexOf(leftId) % PAIR_COLORS.length];
  const leftOfRight = (rightId: string) => Object.keys(pairs).find((l) => pairs[l] === rightId);

  const clickLeft = (id: string) => {
    if (disabled) return;
    if (pairs[id]) {
      // eşleşmeyi boz
      const next = { ...pairs };
      delete next[id];
      setPairs(next);
      setSelectedLeft(id);
      return;
    }
    // Seçimi kaldırmak yerine hep seç: sıradaki kelime otomatik seçiliyken
    // ona tekrar dokunmak seçimi bozmamalı.
    setSelectedLeft(id);
  };

  const clickRight = (id: string) => {
    if (disabled || !selectedLeft) return;
    const next = { ...pairs };
    const previousOwner = leftOfRight(id);
    if (previousOwner) delete next[previousOwner];
    next[selectedLeft] = id;
    setPairs(next);
    // sıradaki eşleşmemiş sol kelimeyi otomatik seç
    setSelectedLeft(question.left.find((l) => !next[l.id])?.id ?? null);
    if (Object.keys(next).length === question.left.length) submit(next);
  };

  const resultClass = (leftId: string) =>
    correctPairs
      ? pairs[leftId] === correctPairs[leftId]
        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60"
        : "border-red-500 bg-red-50 animate-shake dark:bg-red-950/60"
      : null;

  const rightText = (rightId: string | undefined) => question.right.find((r) => r.id === rightId)?.text;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{question.instruction}</p>
        {!correctPairs && (
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${
              secondsLeft <= 10 ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-slate-100 dark:bg-slate-800"
            }`}
          >
            ⏱ {secondsLeft} sn
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          {question.left.map((l) => {
            const paired = Boolean(pairs[l.id]);
            const cls =
              resultClass(l.id) ??
              (paired
                ? colorOf(l.id)
                : selectedLeft === l.id
                  ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-400 dark:bg-indigo-950/60"
                  : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900");
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => clickLeft(l.id)}
                disabled={disabled}
                className={`min-h-14 w-full rounded-xl border-2 px-3 py-2 text-left font-semibold transition ${cls}`}
              >
                {l.text}
                {correctPairs && pairs[l.id] !== correctPairs[l.id] && (
                  <span className="block text-xs font-normal text-emerald-700 dark:text-emerald-300">
                    ✓ {rightText(correctPairs[l.id])}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          {question.right.map((r) => {
            const owner = leftOfRight(r.id);
            const cls = owner
              ? (resultClass(owner) ?? colorOf(owner))
              : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900";
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => clickRight(r.id)}
                disabled={disabled}
                className={`min-h-14 w-full rounded-xl border-2 px-3 py-2 text-left transition ${cls} ${
                  selectedLeft && !disabled ? "hover:border-indigo-400" : ""
                }`}
              >
                {r.text}
              </button>
            );
          })}
        </div>
      </div>

      {!disabled && (
        <p className="text-center text-xs text-slate-500">
          Önce soldan bir kelime, sonra sağdan anlamını seç. Eşleşmeyi bozmak için kelimeye tekrar dokun.
        </p>
      )}
    </div>
  );
}
