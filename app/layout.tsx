import type { Metadata, Viewport } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { storageMode } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kelime Oyunu", template: "%s · Kelime Oyunu" },
  description: "A1'den C1'e seviyeli İngilizce kelime ve kalıp öğrenme oyunu.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Vercel'de veri deposu bağlı değilse her sayfa çökeceğine kurulum adımlarını göster
  if (storageMode() === "missing") {
    return (
      <html lang="tr">
        <body>
          <main className="mx-auto w-full max-w-2xl px-4 py-12">
            <StorageMissing />
          </main>
        </body>
      </html>
    );
  }
  return (
    <html lang="tr">
      <body>
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}

function StorageMissing() {
  return (
    <section className="card space-y-4">
      <h1 className="text-2xl font-bold">Kurulum bitmedi: veri deposu bağlı değil</h1>
      <p>
        Oyun, oyuncu ilerlemesini Vercel&apos;de <b>Upstash Redis</b> içinde saklar. Bu sitede Redis bağlantı
        ayarları bulunamadı.
      </p>
      <ol className="list-decimal space-y-2 pl-6">
        <li>
          Vercel&apos;de projeyi aç → <b>Storage</b> → <b>Create Database</b> → <b>Upstash</b> (Redis) → oluştur.
        </li>
        <li>
          <b>Connect Project</b> ile bu projeye bağla (Production ortamı işaretli olsun). Ayarlar (
          <code>KV_REST_API_URL</code>, <code>KV_REST_API_TOKEN</code>) otomatik eklenir.
        </li>
        <li>
          <b>Deployments</b> → son dağıtımın menüsü → <b>Redeploy</b>. Ayarlar ancak yeniden dağıtımdan sonra
          geçerli olur.
        </li>
      </ol>
    </section>
  );
}
