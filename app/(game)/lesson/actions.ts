"use server";

import { getCurrentPlayer } from "@/lib/auth";
import {
  GameError,
  markQuestionShown,
  startSession,
  submitAnswer,
  type AnswerFeedback,
} from "@/lib/game/engine";
import type { PublicQuestion } from "@/lib/game/questions";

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

export async function startLesson(
  levelId: string,
): Promise<{ ok: true; sessionId: string; questions: PublicQuestion[] } | Fail> {
  try {
    const player = await playerOrFail();
    return { ok: true, ...(await startSession(player.username, levelId)) };
  } catch (err) {
    return fail(err);
  }
}

export async function questionShown(sessionId: string, index: number): Promise<void> {
  const player = await getCurrentPlayer();
  if (player) await markQuestionShown(player.username, sessionId, index);
}

/** İstemci sadece hangi soruya ne cevap verdiğini gönderir; kontrol ve puan sunucuda. */
export async function answerQuestion(input: {
  sessionId: string;
  index: number;
  answer: string;
  responseMs: number;
}): Promise<({ ok: true } & AnswerFeedback) | Fail> {
  try {
    const player = await playerOrFail();
    return { ok: true, ...(await submitAnswer(player.username, input)) };
  } catch (err) {
    return fail(err);
  }
}
