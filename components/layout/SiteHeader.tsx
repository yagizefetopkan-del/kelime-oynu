import Link from "next/link";
import { logout } from "@/app/(auth)/actions";
import { getCurrentPlayer, isAdmin } from "@/lib/auth";

export async function SiteHeader() {
  const [player, admin] = await Promise.all([getCurrentPlayer(), isAdmin()]);

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <nav className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3">
        <Link href="/" className="mr-auto text-lg font-bold">
          🎯 Kelime Oyunu
        </Link>

        <Link href="/kelime-avi" className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
          Kelime Avı
        </Link>

        <Link href="/sohbet" className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
          💬 <span className="hidden sm:inline">Sohbet</span>
        </Link>

        <Link href="/about" className="hidden rounded-lg px-3 py-2 text-sm hover:bg-slate-100 sm:inline-block dark:hover:bg-slate-800">
          Hakkında
        </Link>

        {/* Yönetim butonu herkese görünür; panel yine şifreyle korunur */}
        <Link
          href="/admin"
          className={`rounded-lg px-3 py-2 text-sm ${
            admin
              ? "bg-amber-100 font-semibold text-amber-800 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-200"
              : "hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
          title={admin ? "Yönetim paneli (giriş yapıldı)" : "Yönetim paneli"}
        >
          🛠️ <span className="hidden sm:inline">Yönetim</span>
        </Link>

        {player ? (
          <>
            <Link
              href="/profile"
              className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Profilim"
            >
              <span className="hidden text-slate-500 sm:inline">{player.displayName} · </span>⭐ {player.xp} XP
            </Link>
            <form action={logout}>
              <button type="submit" className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                Çıkış
              </button>
            </form>
          </>
        ) : (
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            Giriş
          </Link>
        )}
      </nav>
    </header>
  );
}
