# İngilizce Kelime Oyunu

CEFR seviyeli (A1 → C1) İngilizce kelime ve kalıp öğrenme oyunu.
**Next.js (App Router) + TypeScript + Tailwind.** Veritabanı kurulumu gerekmez.

> Durum: Raporun 0–5. aşamalarının hepsi tamam. Kalan tek iş Vercel'e yayınlamak (aşağıda).

## Oyunda neler var?

- **5 dünya:** A1 (10 bölüm), A2 / B1 / B2 / C1 (5'er bölüm) ve her dünyanın sonunda bir Boss sınavı.
  Bir dünya, önceki dünyanın Boss sınavı geçilince ya da seviye testiyle açılır.
- **Seviye testi** (`/placement`): 20 soru, her seviyeden 4. Bir seviyede en az 3 doğru, o
  seviye biliniyor demektir; art arda bilinen seviyelerin bir üstü açılır. Seviye hiç düşmez.
  Testte XP verilmez ve tekrar kutuları değişmez.
- **Oyun modları:** Çoktan Seçmeli (EN→TR, TR→EN), Harf Dizme, Boşluk Doldur (örnek cümlede
  boşluk + Türkçe ipucu), Dinle-Yaz (tarayıcının sesiyle; ses yoksa Türkçesi gösterilir),
  Eşleştir, Kalıp Tamamla ve Tuzak Avı.
- **İzmir'de Sohbet** (`/sohbet`): yabancı biriyle İngilizce konuşmak için 10 konuda ~125 hazır cümle
  (`data/hunt/sohbet.txt`), sesli okuma, konuşma ipuçları ve İzmir'de buluşma fikirleri. Alıştırması Kelime
  Avı'nın **Sohbet** bölümündedir (`/kelime-avi?src=S`); "Cevap ver" modu karşı tarafın repliğine uygun cevabı sorar.
- **Kelime Avı** (`/kelime-avi`): serbest çalışma alanı, dört bölüm:
  - Kitap: Elementary ve Pre-Int wordlist'leri tek listede, ünite 1–21 (`data/hunt/book-words.json`);
  - En Sık 3000 kelime (100'lük dilimler, `data/hunt/top-*.txt`);
  - 270+ kalıp, örnek cümleleriyle (`data/hunt/patterns.txt` + `data/patterns.json`);
  - dünyaların A1–C1 kelimeleri.

  Modlar: Seç, Harf Birleştir, Cümle, Eşleştir, Kart, Yaz, Edat. Ana oyunla birleşiktir: turlar
  sunucuda üretilir (`lib/hunt/rounds.ts`, `startHuntSession`), cevaplar sunucuda kontrol edilir,
  XP / seri / rozetler / Leitner kutuları ortaktır. Kitap, 3000 kelime ve kalıplar içerik havuzunda
  `source: "hunt"` öğeleri olarak durur: derslere girmez ama Günlük Tekrar'a ve istatistiklere girer.
  Kart modu (kendini değerlendirme) ve Yaz / Harf'te ikinci denemede bilinen kelime XP vermez.
  `hunt:<isim>` anahtarında yalnız ayarlar ve günlük hedef sayacı saklanır.
- **Günlük tekrar:** Leitner kutularına göre (1/2/4/8/16 gün). Profilde rozetler ve istatistikler var.
- Doğru cevap kontrolü ve XP hesabı **sunucuda** yapılır.

## Nasıl çalışıyor?

- **Giriş:** Oyuncu sadece bir kullanıcı adı yazar (şifre yok). Ad, `oyuncu` adlı bir cookie'de tutulur.
  Aynı adı yazan, aynı ilerlemeye devam eder.
- **İçerik** (kelimeler, kalıplar, bölümler): `data/*.json` dosyalarından gelir, koda gömülür.
- **Oyuncu verileri** (profil, XP, ilerleme):
  - Localde → `.data/db.json` dosyası (otomatik oluşur, kurulum yok)
  - Vercel'de → Upstash Redis (Vercel'in dosya sistemi kalıcı değildir, bu yüzden gerekli)
- **Yönetim paneli** (`/admin`): `ADMIN_PASSWORD` ile korunur. Oyuncular ve son etkinlik,
  oyuncu ayrıntısı, içerik ekleme/düzenleme/onaylama, en çok yanlış yapılan öğeler ve bölüm
  istatistikleri. Panelde yapılan içerik değişiklikleri `data/*.json` dosyalarına yazılmaz;
  veri deposunda (`content:edits` anahtarı) saklanır ve JSON içeriğinin üstüne uygulanır.
  Kalıcı olmasını istediğin düzeltmeleri ileride JSON dosyalarına da taşıyabilirsin.

## Localde çalıştırma

```powershell
npm install
```

```powershell
npm run dev
```

→ http://localhost:3000

Yönetim paneli için `.env.local` dosyasına `ADMIN_PASSWORD=...` yaz (örnek: `.env.example`).

## Vercel'e yayınlama

1. Projeyi GitHub'a gönder, Vercel'de **Import Project** ile içe aktar.
2. Vercel projesinde **Storage → Upstash (Redis) → Create/Connect**. `KV_REST_API_URL` ve
   `KV_REST_API_TOKEN` otomatik eklenir (ücretsiz katman yeterli).
3. **Settings → Environment Variables** → `ADMIN_PASSWORD` ekle.
4. Yeniden deploy et.

## Testler

```powershell
npm run typecheck
```

```powershell
npm test
```

## Klasör yapısı

```
app/
  (auth)/login, actions.ts   kullanıcı adıyla giriş, çıkış, yönetici girişi
  (game)/page.tsx            ana harita (dünyalar ve bölümler)
  about/page.tsx             atıflar (NGSL, PHaVE, Tatoeba…) + gizlilik notu
  admin/                     yönetim paneli (ADMIN_PASSWORD)
lib/
  content.ts (+test)         içerik: JSON'dan öğeler ve bölümler
  store.ts                   veri deposu: yerel dosya / Upstash Redis
  players.ts                 oyuncu profilleri
  auth.ts                    cookie ile oturum, yönetici kontrolü
  srs.ts (+test)             Leitner aralıklı tekrar
  scoring.ts (+test)         XP, combo, yıldız kuralları
data/
  a1-lessons.json            A1'in 10 bölümü (120 kelime, örnek cümleli)
  patterns.json              collocation, phrasal verb, edat, cümle kalıbı, false friend
  starter-words.json         A2–C1 başlangıç kelimeleri
  generated/                 aşağıdaki script'lerin çıktıları
scripts/seed/                içerik genişletme script'leri
```

## İçeriği genişletme (isteğe bağlı)

| Komut | Ne yapar |
|---|---|
| `npm run data:ngsl` | `data/ngsl.csv` (NGSL 1.2, [indir](https://www.newgeneralservicelist.com/new-general-service-list)) → `data/generated/ngsl.json`. Türkçesi olmayan kelimeler oyunda sorulmaz. |
| `npm run data:dictionary` | Free Dictionary API'den fonetik + ses bağlantısı → `data/generated/dictionary.json`. `-- --limit=50` ile deneyebilirsin. |
| `npm run data:tatoeba` | [Tatoeba](https://tatoeba.org/en/downloads) dosyaları (`eng_sentences_detailed.tsv`, `tur_sentences_detailed.tsv`, `links.csv`) `data/tatoeba/` içinde → `data/generated/examples.json` |

Script'ler çalıştıktan sonra uygulamayı yeniden başlat / yeniden deploy et.

## Kurallar

- **Puanlama:** doğru 10 XP, ≤3 sn +5, art arda 5. doğrudan itibaren ×1,5.
  Yıldız: %70 → 1★, %85 → 2★, %95 → 3★; sonraki bölüm 2★ ile açılır. Boss: 30 soru, %75.
- **Leitner:** kutu aralıkları 1/2/4/8/16 gün; doğru → üst kutu, yanlış → kutu 1.
- **Doğru cevap ve XP hesabı sunucuda** yapılacak; istemci sadece verdiği cevabı gönderir.

## Lisanslar
NGSL (CC BY-SA 4.0), Tatoeba (CC BY 2.0 FR), PHaVE (Garnier & Schmitt, 2015) atıfları `/about` sayfasındadır.
Oxford 3000/5000 yalnızca seviye referansı olarak kullanılmış, uygulamaya kopyalanmamıştır.
