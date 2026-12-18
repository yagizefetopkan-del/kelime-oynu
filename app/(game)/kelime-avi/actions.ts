"use server";

// Kelime Avı: sorular ve puanlama sunucuda, ana oyunun motoruyla (XP, seri, rozet,
// tekrar kutusu ortak). İstemci sadece seçimini/cevabını gönderir.

import { getCurrentPlayer } from "@/lib/auth";
import {
  checkHuntPair,
  GameError,
  markQuestionShown,
  startHuntSession,
  submitAnswer,
  type AnswerFeedback,
} from "@/lib/game/engine";
import type { PublicQuestion } from "@/lib/game/questions";
import { isHuntMode, type HuntDir } from "@/lib/hunt/rounds";
import { getHuntBoxes, saveHuntMeta, type HuntBoxes } from "@/lib/hunt/state";

type Fail = { ok: false; error: string };

async function playerOrFail() {
  const player = await getCurrentPlayer();
  if (!player) throw new GameError("Oturumun kapanmış, tekrar giriş yap.");
  return player;
}

function fail(err: unknown): Fail {
  if (err instanceof GameError) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: "Beklenmeyen bir hata oluştu." };
}

const str = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");

export async function huntStart(input: {
  src: string;
  unit: string;
  mode: string;
  dir: string;
  ids?: string[];
  hard?: boolean;
}): Promise<{ ok: true; sessionId: string; questions: PublicQuestion[] } | Fail> {
  try {
    const player = await playerOrFail();
    if (!isHuntMode(input.mode)) throw new GameError("Geçersiz mod.");
    const dir: HuntDir = input.dir === "tr" || input.dir === "mix" ? input.dir : "en";
    const ids = Array.isArray(input.ids) ? input.ids.slice(0, 20).map((i) => str(i, 120)).filter(Boolean) : undefined;
    return {
      ok: true,
      ...(await startHuntSession(player.username, {
        src: str(input.src, 2),
        unit: str(input.unit, 4),
        mode: input.mode,
        dir,
        ids,
        hard: input.hard === true,
      })),
    };
  } catch (err) {
    return fail(err);
  }
}

export async function huntShown(sessionId: string, index: number): Promise<void> {
  const player = await getCurrentPlayer();
  if (player) await markQuestionShown(player.username, str(sessionId, 64), Number(index));
}

export async function huntAnswer(input: {
  sessionId: string;
  index: number;
  answer: string;
  responseMs: number;
}): Promise<({ ok: true; boxes?: HuntBoxes } & AnswerFeedback) | Fail> {
  try {
    const player = await playerOrFail();
    const fb = await submitAnswer(player.username, {
      sessionId: str(input.sessionId, 64),
      index: Number(input.index),
      answer: str(input.answer, 2000),
      responseMs: Number(input.responseMs),
    });
    if (!fb.finished) return { ok: true, ...fb };
    // Tur bitti: tekrar kutusu güncellendi; kart kutusu ekranı yeni hâlleri alır
    return { ok: true, ...fb, boxes: await getHuntBoxes(player.username) };
  } catch (err) {
    return fail(err);
  }
}

export async function huntPair(input: {
  sessionId: string;
  index: number;
  leftId: string;
  rightId: string;
}): Promise<{ ok: true; correct: boolean; leftRef: string | null; rightRef: string | null } | Fail> {
  try {
    const player = await playerOrFail();
    return {
      ok: true,
      ...(await checkHuntPair(player.username, {
        sessionId: str(input.sessionId, 64),
        index: Number(input.index),
        leftId: str(input.leftId, 32),
        rightId: str(input.rightId, 32),
      })),
    };
  } catch (err) {
    return fail(err);
  }
}

/** Ayarlar ve günlük hedef sayacı. */
export async function saveHunt(meta: unknown): Promise<{ ok: boolean }> {
  const player = await getCurrentPlayer();
  if (!player) return { ok: false };
  if (JSON.stringify(meta ?? null).length > 4000) return { ok: false };
  await saveHuntMeta(player.username, meta);
  return { ok: true };
}
