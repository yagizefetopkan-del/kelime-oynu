import type { Metadata } from "next";
import { getItems } from "@/lib/content";

export const metadata: Metadata = { title: "Hakkında ve atıflar" };

export default function AboutPage() {
  // Tatoeba örnek cümlelerinin yazarları (lisans gereği atıf)
  const authors = Array.from(
    new Set(
      getItems()
        .filter((i) => i.exampleSource === "tatoeba" && i.exampleAuthor)
        .flatMap((i) =>
        (i.exampleAuthor ?? "")
          .split("·")
          .map((s) => s.replace(/^(EN|TR):/, "").trim())
          .filter((s) => s && s !== "anonim"),
      ),
    ),
  ).sort((a, b) => a.localeCompare(b));

  return (
    <article className="mx-auto max-w-3xl space-y-8 leading-relaxed">
      <header>
        <h1 className="text-3xl font-bold">Hakkında</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Bu oyun, İngilizce kelime ve kalıpları CEFR seviyelerine (A1–C1) göre, aralıklı tekrar
          (Leitner) yöntemiyle öğretmek için hazırlanmıştır.
        </p>
      </header>

      <section className="card space-y-4">
        <h2 className="text-xl font-bold">Kaynaklar ve lisanslar</h2>
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <b>New General Service List (NGSL) 1.2</b> — Browne, C., Culligan, B. &amp; Phillips, J.
            (2013).{" "}
            <a className="link" href="https://www.newgeneralservicelist.com/new-general-service-list" target="_blank" rel="noreferrer">
              newgeneralservicelist.com
            </a>{" "}
            — Lisans:{" "}
            <a className="link" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
              CC BY-SA 4.0
            </a>
            . Kelime listesi bu kaynaktan alınmış, Türkçe karşılıklar ve seviye etiketleri
            eklenerek uyarlanmıştır; uyarlanmış liste de aynı lisansla paylaşılır.
          </li>
          <li>
            <b>NGSL-Spoken</b> — Browne, C. &amp; Culligan, B. —{" "}
            <a className="link" href="https://www.newgeneralservicelist.com/ngsl-spoken" target="_blank" rel="noreferrer">
              newgeneralservicelist.com
            </a>{" "}
            — CC BY-SA 4.0.
          </li>
          <li>
            <b>PHaVE List</b> — Garnier, M. &amp; Schmitt, N. (2015). The PHaVE List: A pedagogical
            list of phrasal verbs and their most frequent meaning senses.{" "}
            <i>Language Teaching Research, 19</i>(6).{" "}
            <a className="link" href="https://doi.org/10.1177/1362168814559798" target="_blank" rel="noreferrer">
              doi:10.1177/1362168814559798
            </a>
            . Phrasal verb seçimi bu listeye dayanır; açıklamalar ve örnekler bu proje için
            yazılmıştır.
          </li>
          <li>
            <b>Tatoeba</b> örnek cümleleri —{" "}
            <a className="link" href="https://tatoeba.org" target="_blank" rel="noreferrer">
              tatoeba.org
            </a>{" "}
            — Lisans:{" "}
            <a className="link" href="https://creativecommons.org/licenses/by/2.0/fr/" target="_blank" rel="noreferrer">
              CC BY 2.0 FR
            </a>
            . Her örnek cümlenin yazarı oyunda cümlenin altında da gösterilir.
          </li>
          <li>
            <b>Free Dictionary API</b> —{" "}
            <a className="link" href="https://dictionaryapi.dev/" target="_blank" rel="noreferrer">
              dictionaryapi.dev
            </a>{" "}
            (fonetik yazım ve ses bağlantıları). Ses kayıtları Wiktionary/Wikimedia Commons
            kaynaklıdır ve kendi lisanslarına (çoğunlukla CC BY-SA) tabidir.
          </li>
          <li>
            Seviye etiketlemesinde Oxford 3000/5000 listeleri yalnızca <i>referans</i> olarak
            kullanılmıştır; bu listeler uygulamaya kopyalanmamıştır.
          </li>
          <li>
            Başlangıç bölümlerindeki örnek cümleler, kalıp açıklamaları ve “Tuzak Avı” içerikleri bu
            proje için yazılmıştır.
          </li>
          <li>
            <b>Kelime Avı</b>: Kitap bölümündeki kelimeler{" "}
            <i>Oxford Insight Elementary / Pre-Intermediate Wordlist</i> kitap listelerinden alınmıştır (© Oxford
            University Press); Türkçe karşılıklar kitaptaki tanımlara göre yazılmıştır. “En Sık 3000” listesi ve
            270+ kalıp (örnek cümleleriyle) bu proje için hazırlanmıştır; Oxford 3000 listesinden kopyalanmamıştır.
          </li>
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="text-xl font-bold">Tatoeba cümle yazarları</h2>
        {authors.length === 0 ? (
          <p className="text-slate-500">Henüz Tatoeba cümlesi içe aktarılmadı.</p>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Oyundaki örnek cümleleri yazan/çeviren Tatoeba katkıcıları ({authors.length}):{" "}
            {authors.join(", ")}.
          </p>
        )}
      </section>

      <section id="gizlilik" className="card scroll-mt-24 space-y-3">
        <h2 className="text-xl font-bold">Gizlilik ve KVKK aydınlatma metni</h2>
        <p>
          Giriş için yalnızca bir <b>kullanıcı adı</b> istenir; e-posta veya şifre alınmaz.
          Kullanıcı adın tarayıcında bir çerezde (cookie) tutulur. Oyun oynarken <b>verdiğin cevaplar, doğru/yanlış bilgisi, cevap süreleri, oyun
          oturumları, puanların ve rozetlerin</b> kaydedilir.
        </p>
        <p>
          Bu veriler yalnızca (1) öğrenme ilerlemeni ve tekrar zamanlarını hesaplamak, (2) sana
          kişisel istatistik göstermek ve (3) yöneticilerin içeriği iyileştirmesi (ör. en zor
          kelimeleri bulmak) için kullanılır. Yöneticiler kullanıcı bazında aktiviteyi
          görebilir. Veriler üçüncü kişilerle paylaşılmaz ve reklam amacıyla kullanılmaz.
        </p>
        <p>
          Şifre olmadığı için kullanıcı adını bilen biri senin ilerlemenle oynayabilir; kişisel
          bilgi içeren bir ad seçme. Veriler uygulamanın sunucusunda saklanır. Verilerinin
          silinmesini istediğinde yöneticiye başvurabilirsin. 6698 sayılı KVKK kapsamındaki haklarını (bilgi talep etme,
          düzeltme, silme) kullanmak için yöneticiyle iletişime geçebilirsin.
        </p>
      </section>
    </article>
  );
}
