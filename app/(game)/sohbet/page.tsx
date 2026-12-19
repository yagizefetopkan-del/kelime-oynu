import type { Metadata } from "next";
import Link from "next/link";
import { SpeakButton } from "@/components/ui/SpeakButton";
import { requirePlayer } from "@/lib/auth";
import { SOHBET_TOPICS, sohbetEntries } from "@/lib/hunt/words";

export const metadata: Metadata = { title: "İzmir'de Sohbet" };

// Almanya'dan gelen, yalnız İngilizce konuşan biriyle İzmir'de sohbet rehberi.
// Cümleler data/hunt/sohbet.txt'de; alıştırması Kelime Avı → Sohbet bölümünde.

const RULES: [string, string][] = [
  ["Kısa cümle kur", "Uzun cümleyi kafanda Türkçeden çevirme. Buradaki hazır cümleleri kullan; kısa ve doğru, uzun ve karışıktan iyidir."],
  ["Soruyu geri çevir", "Cevap verdikten sonra “What about you?” de. Sohbet onda kalır, sen de dinlerken nefes alırsın."],
  ["Anlamamak ayıp değil", "“Sorry, could you say that again?” demek seni kötü göstermez; dinlediğini gösterir. Ona da İngilizcenin ikinizin de ana dili olmadığını hatırlat."],
  ["Onun kelimelerini kullan", "O bir kelime söylediyse aynısını cevabında tekrar et. Doğru telaffuzu ve kullanımı ondan bedavaya öğrenirsin."],
  ["Planı net yap", "Almanya'da dakiklik ve net plan önemlidir. “Saturday at seven, at the Clock Tower?” gibi gün + saat + yer söyle, geç kalırsan önceden yaz."],
  ["İltifatın dozunu ayarla", "Gülüşünü, tarzını, esprilerini öv; görünüşe takılıp kalma. Bir iltifat yeter, her mesajda tekrar etme."],
  ["Hayırı dinle", "“Maybe another time” derse ısrar etme: “No worries!” de ve konuyu değiştir. Rahat ve saygılı olmak en çekici hâldir."],
];

const TALK_ABOUT: [string, string][] = [
  ["Almanya'daki hayatı", "What do you miss most about Germany?"],
  ["İzmir'de ilk izlenimleri", "How do you like it here so far?"],
  ["Okul / iş", "Do you work or study here?"],
  ["Müzik, dizi, film", "Can you recommend a good series?"],
  ["Seyahat", "Where is the best place you've ever been?"],
  ["Yemek", "Have you tried Turkish coffee?"],
  ["Hafta sonu planları", "What do you usually do on weekends?"],
  ["Türkçe öğrenmek", "I can teach you some Turkish."],
];

const IZMIR_IDEAS: [string, string, string][] = [
  ["🌅", "Kordon'da gün batımı", "Let's watch the sunset at Kordon."],
  ["⛴️", "Karşıyaka'ya vapur + çay", "We can take the ferry to Karşıyaka."],
  ["🛍️", "Kemeraltı + Kızlarağası Hanı'nda Türk kahvesi", "Have you been to Kemeraltı yet?"],
  ["🛗", "Asansör'den şehir manzarası", "The view from Asansör is amazing."],
  ["🥐", "Boyoz + gevrek kahvaltısı", "You should try boyoz and gevrek for breakfast."],
  ["🏄", "Alaçatı'da rüzgâr sörfü ve taş sokaklar", "You should try windsurfing in Alaçatı."],
  ["🏛️", "Efes antik kenti günübirlik", "Ephesus is only an hour away."],
  ["🍇", "Şirince köyü", "Şirince is a cute little village."],
];

export default async function SohbetPage() {
  await requirePlayer();
  const entries = sohbetEntries();

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="text-3xl font-bold">💬 İzmir&apos;de Sohbet</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Almanya&apos;dan gelen, Türkçe bilmeyen biriyle İngilizce konuşmak için hazır cümleler: tanışma, İzmir&apos;i
          gezdirme, buluşma teklif etme, hafif flört ve dil bariyerini aşma. Her cümleyi 🔊 ile dinle (ikinci basışta
          yavaş okur), sonra alıştırmayla ezberle.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/kelime-avi?src=S" className="btn-primary">
            🎯 Alıştırma yap (tüm konular)
          </Link>
          <a href="#konular" className="btn-secondary">
            Cümlelere git ↓
          </a>
        </div>
        <p className="text-sm text-slate-500">
          Alıştırmada “Cevap ver” sekmesi onun söylediği bir cümleyi gösterir, sen en uygun cevabı seçersin. Doğru
          cevaplar XP verir; zorlandığın cümleler Günlük Tekrar&apos;a gelir.
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="text-xl font-bold">🧭 Altın kurallar</h2>
        <ul className="space-y-2">
          {RULES.map(([t, d]) => (
            <li key={t}>
              <b>{t}:</b> <span className="text-slate-600 dark:text-slate-400">{d}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="text-xl font-bold">🗣️ Ne hakkında konuşabilirsin?</h2>
          <ul className="space-y-2">
            {TALK_ABOUT.map(([t, q]) => (
              <li key={t} className="flex items-start gap-2">
                <span className="flex-1">
                  <b>{t}</b>
                  <br />
                  <span lang="en" className="text-indigo-700 dark:text-indigo-300">
                    {q}
                  </span>
                </span>
                <SpeakButton text={q} />
              </li>
            ))}
          </ul>
        </section>

        <section className="card space-y-3">
          <h2 className="text-xl font-bold">📍 İzmir&apos;de buluşma fikirleri</h2>
          <ul className="space-y-2">
            {IZMIR_IDEAS.map(([e, t, q]) => (
              <li key={t} className="flex items-start gap-2">
                <span className="text-xl">{e}</span>
                <span className="flex-1">
                  <b>{t}</b>
                  <br />
                  <span lang="en" className="text-indigo-700 dark:text-indigo-300">
                    {q}
                  </span>
                </span>
                <SpeakButton text={q} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section id="konular" className="space-y-4">
        <h2 className="text-2xl font-bold">Konulara göre cümleler</h2>
        {SOHBET_TOPICS.map((t) => {
          const list = entries.filter((e) => e.topic === t.id);
          return (
            <details key={t.id} className="card group" open={t.id === "1"}>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <span className="text-2xl">{t.emoji}</span>
                <span className="flex-1">
                  <span className="block text-lg font-bold">{t.label}</span>
                  <span className="text-sm text-slate-500">
                    {t.about} · {list.length} cümle
                  </span>
                </span>
                <span className="text-slate-400 transition group-open:rotate-180">▾</span>
              </summary>
              <ul className="mt-4 space-y-3">
                {list.map((e) => (
                  <li key={e.en} className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
                    {e.herEn && (
                      <p className="mb-1 text-sm text-slate-500">
                        O: <span lang="en">“{e.herEn}”</span> <span className="italic">({e.herTr})</span>
                      </p>
                    )}
                    <div className="flex items-start gap-2">
                      <span className="flex-1">
                        <span lang="en" className="font-semibold">
                          {e.herEn ? "Sen: " : ""}
                          {e.en}
                        </span>
                        <br />
                        <span className="text-slate-600 dark:text-slate-400">{e.tr}</span>
                      </span>
                      <SpeakButton text={e.en} />
                    </div>
                  </li>
                ))}
              </ul>
              <Link href={`/kelime-avi?src=S&unit=${t.id}`} className="btn-secondary mt-4 inline-block">
                Bu konuyu çalış →
              </Link>
            </details>
          );
        })}
      </section>
    </div>
  );
}
