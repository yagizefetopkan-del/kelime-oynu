import "server-only";

// Oyuncu verileri için basit anahtar-değer deposu.
//  - Localde: proje içindeki .data/db.json dosyası (kurulum gerekmez)
//  - Vercel'de: Upstash Redis (Vercel Marketplace'ten tek tıkla eklenir;
//    KV_REST_API_URL / KV_REST_API_TOKEN değişkenleri otomatik gelir)
// Vercel'in dosya sistemi kalıcı olmadığı için orada dosya modu kullanılamaz.

import { Redis } from "@upstash/redis";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  sadd(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
  /** Listenin başına ekler; maxLen verilirse liste o uzunlukta kırpılır. */
  lpush(key: string, value: unknown, maxLen?: number): Promise<void>;
  /** Redis gibi: stop dahil, -1 = son eleman. */
  lrange<T>(key: string, start: number, stop: number): Promise<T[]>;
}

// ---------------------------------------------------------------- Redis
class RedisStore implements Store {
  constructor(private redis: Redis) {}
  async get<T>(key: string) {
    return (await this.redis.get<T>(key)) ?? null;
  }
  async set(key: string, value: unknown) {
    await this.redis.set(key, value);
  }
  async sadd(key: string, member: string) {
    await this.redis.sadd(key, member);
  }
  async smembers(key: string) {
    return this.redis.smembers(key);
  }
  async lpush(key: string, value: unknown, maxLen?: number) {
    await this.redis.lpush(key, value);
    if (maxLen) await this.redis.ltrim(key, 0, maxLen - 1);
  }
  async lrange<T>(key: string, start: number, stop: number) {
    return this.redis.lrange<T>(key, start, stop);
  }
}

// ---------------------------------------------------------------- Dosya
type FileDb = {
  kv: Record<string, unknown>;
  sets: Record<string, string[]>;
  lists: Record<string, unknown[]>;
};

class FileStore implements Store {
  private db: FileDb | null = null;
  constructor(private file: string) {}

  // Her işlemde dosyadan yeniden okunur: Next.js geliştirme modunda sayfalar ve
  // Server Action'lar ayrı modül kopyaları kullanır; bellekte önbellek tutulursa
  // biri diğerinin yazdığını göremez. (Yerel kullanım için yeterince hızlı.)
  private load(): FileDb {
    this.db = existsSync(this.file)
      ? (JSON.parse(readFileSync(this.file, "utf8")) as FileDb)
      : { kv: {}, sets: {}, lists: {} };
    return this.db;
  }

  private save() {
    mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    renameSync(tmp, this.file);
  }

  async get<T>(key: string) {
    const v = this.load().kv[key];
    return v === undefined ? null : (structuredClone(v) as T);
  }
  async set(key: string, value: unknown) {
    this.load().kv[key] = structuredClone(value);
    this.save();
  }
  async sadd(key: string, member: string) {
    const db = this.load();
    const set = (db.sets[key] ??= []);
    if (!set.includes(member)) {
      set.push(member);
      this.save();
    }
  }
  async smembers(key: string) {
    return [...(this.load().sets[key] ?? [])];
  }
  async lpush(key: string, value: unknown, maxLen?: number) {
    const db = this.load();
    const list = (db.lists[key] ??= []);
    list.unshift(structuredClone(value));
    if (maxLen && list.length > maxLen) list.length = maxLen;
    this.save();
  }
  async lrange<T>(key: string, start: number, stop: number) {
    const list = this.load().lists[key] ?? [];
    const end = stop < 0 ? list.length + stop + 1 : stop + 1;
    return structuredClone(list.slice(start, end)) as T[];
  }
}

// ---------------------------------------------------------------- Seçim
/**
 * Upstash bağlantısı. Vercel entegrasyonu değişkenleri farklı adlarla ekleyebilir:
 * KV_REST_API_URL/TOKEN, UPSTASH_REDIS_REST_URL/TOKEN, bunların önekli halleri
 * (ör. STORAGE_KV_REST_API_URL) ya da yalnız REDIS_URL / KV_URL
 * (rediss://default:<token>@<ad>.upstash.io:6379). Hepsi kabul edilir.
 */
function redisEnv(): { url: string; token: string } | null {
  const env = process.env;
  const val = (k: string) => (env[k] ?? "").trim();
  const pairs: [string, string][] = [
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
  ];
  // Önekli adlar: <ÖNEK>_KV_REST_API_URL gibi
  for (const k of Object.keys(env)) {
    for (const suffix of ["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL", "REDIS_REST_API_URL"]) {
      if (k !== suffix && k.endsWith("_" + suffix)) pairs.push([k, k.replace(/URL$/, "TOKEN")]);
    }
  }
  for (const [u, t] of pairs) {
    if (val(u) && val(t)) return { url: val(u), token: val(t) };
  }
  // Yalnız Redis bağlantı adresi verilmişse (Upstash): REST adresi ve anahtar ondan çıkarılır
  for (const k of Object.keys(env)) {
    if (!/(^|_)(REDIS_URL|KV_URL)$/.test(k)) continue;
    try {
      const u = new URL(val(k));
      if (u.hostname.endsWith(".upstash.io") && u.password) {
        return { url: `https://${u.hostname}`, token: decodeURIComponent(u.password) };
      }
    } catch {
      /* geçersiz adres: atla */
    }
  }
  return null;
}

export function storageMode(): "redis" | "file" | "missing" {
  if (redisEnv()) return "redis";
  if (process.env.VERCEL) return "missing";
  return "file";
}

let instance: Store | null = null;

export function getStore(): Store {
  if (instance) return instance;
  const env = redisEnv();
  if (env) {
    instance = new RedisStore(new Redis(env));
  } else if (process.env.VERCEL) {
    throw new Error(
      "Vercel'de veri saklamak için Upstash Redis gerekli: Vercel → Storage → Upstash (Redis) ekle.",
    );
  } else {
    instance = new FileStore(path.join(process.cwd(), ".data", "db.json"));
  }
  return instance;
}
