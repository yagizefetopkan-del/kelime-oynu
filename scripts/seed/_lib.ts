// Veri script'leri için ortak yardımcılar. Çıktılar data/generated/*.json dosyalarına yazılır;
// uygulama bu dosyaları derleme sırasında okur (veritabanı yok).

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const ROOT = process.cwd();
export const DATA_DIR = path.join(ROOT, "data");
export const GENERATED_DIR = path.join(DATA_DIR, "generated");

export function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

export function writeJson(file: string, data: unknown) {
  writeFileSync(file, JSON.stringify(data, null, 1) + "\n");
}

/** Uygulamadaki tüm tek kelimelik öğeler (A1 bölümleri + başlangıç + NGSL). */
export function allWordTerms(): string[] {
  const a1 = readJson<{ lessons: { words: { term: string }[] }[] }>(path.join(DATA_DIR, "a1-lessons.json"));
  const starter = readJson<{ words: { term: string }[] }>(path.join(DATA_DIR, "starter-words.json"));
  const ngsl = readJson<{ term: string }[]>(path.join(GENERATED_DIR, "ngsl.json"));
  const terms = [
    ...a1.lessons.flatMap((l) => l.words.map((w) => w.term)),
    ...starter.words.map((w) => w.term),
    ...ngsl.map((n) => n.term),
  ].map((t) => t.trim().toLowerCase());
  return Array.from(new Set(terms));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** --limit=100 gibi komut satırı argümanlarını okur. */
export function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

export function run(main: () => Promise<void>) {
  main().catch((err: unknown) => {
    console.error("❌", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
