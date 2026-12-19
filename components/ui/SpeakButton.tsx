"use client";

import { speak } from "@/components/games/speak";

/** İngilizce cümleyi tarayıcının sesiyle okur (yavaş okumak için ikinci basış). */
export function SpeakButton({ text, label }: { text: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        // Art arda iki basışta daha yavaş okur: kulak alışsın
        const slow = e.currentTarget.dataset.slow === "1";
        speak(text, slow ? 0.65 : 0.9);
        e.currentTarget.dataset.slow = slow ? "0" : "1";
      }}
      aria-label={label ?? `${text}: sesli oku`}
      title="Dinle (ikinci basışta yavaş)"
      className="shrink-0 rounded-lg px-2 py-1 text-lg hover:bg-slate-200 dark:hover:bg-slate-700"
    >
      🔊
    </button>
  );
}
