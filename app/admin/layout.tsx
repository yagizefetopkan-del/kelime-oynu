import Link from "next/link";
import { adminLogout } from "@/app/(auth)/actions";
import { AdminLoginForm } from "@/components/auth/AdminLoginForm";
import { adminEnabled, isAdmin } from "@/lib/auth";

// Yönetim paneli ADMIN_PASSWORD ile korunur; kontrol sunucu tarafında yapılır.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!adminEnabled()) {
    return (
      <div className="card mx-auto max-w-md space-y-2">
        <h1 className="text-xl font-bold">Yönetim paneli kapalı</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Açmak için <code>.env.local</code> (veya Vercel ortam değişkenleri) içine{" "}
          <code>ADMIN_PASSWORD</code> tanımla ve sunucuyu yeniden başlat.
        </p>
      </div>
    );
  }

  if (!(await isAdmin())) {
    return (
      <div className="card mx-auto max-w-md">
        <h1 className="mb-4 text-xl font-bold">🔒 Yönetim girişi</h1>
        <AdminLoginForm />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-2 text-sm">
        <Link href="/admin" className="btn-secondary">
          Genel bakış
        </Link>
        <Link href="/admin/content" className="btn-secondary">
          İçerik
        </Link>
        <Link href="/admin/insights" className="btn-secondary">
          İçerik analizi
        </Link>
        <form action={adminLogout} className="ml-auto">
          <button type="submit" className="btn-secondary">
            Yönetimden çık
          </button>
        </form>
      </nav>
      {children}
    </div>
  );
}
