// Kullanıcı adı kuralları — esnek ama güvenli.
//  - Türkçe harfler, büyük/küçük harf, rakam, boşluk ve _ - . kullanılabilir
//  - 2–24 karakter; baştaki/sondaki boşluklar silinir, çoklu boşluk teke iner
//  - "Ayşe", "ayşe" ve " AYŞE " aynı oyuncudur (büyük/küçük harf duyarsız)
//  - Ekranda kişinin yazdığı hâli (Ayşe) görünür

export const NAME_MIN = 2;
export const NAME_MAX = 24;

const ALLOWED = /^[\p{L}\p{N} _.-]+$/u;

export type NameResult = { ok: true; key: string; display: string } | { ok: false; error: string };

export function cleanName(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** Oyuncuyu tanımlayan anahtar (kayıt ve cookie için). */
export function nameKey(display: string): string {
  return cleanName(display).toLocaleLowerCase("tr-TR");
}

export function parseName(raw: string): NameResult {
  const display = cleanName(raw);
  const length = [...display].length;
  if (length < NAME_MIN) return { ok: false, error: `İsim en az ${NAME_MIN} karakter olmalı.` };
  if (length > NAME_MAX) return { ok: false, error: `İsim en fazla ${NAME_MAX} karakter olabilir.` };
  if (!ALLOWED.test(display)) {
    return { ok: false, error: "İsimde sadece harf, rakam, boşluk ve _ - . kullanabilirsin." };
  }
  if (!/[\p{L}\p{N}]/u.test(display)) {
    return { ok: false, error: "İsimde en az bir harf veya rakam olmalı." };
  }
  return { ok: true, key: nameKey(display), display };
}

/** Cookie'den gelen anahtar geçerli mi? */
export function isValidKey(key: string): boolean {
  const r = parseName(key);
  return r.ok && r.key === key;
}
