import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Giriş" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <div className="mx-auto max-w-md">
      <div className="card">
        <h1 className="mb-1 text-2xl font-bold">Hoş geldin 👋</h1>
        <p className="mb-6 text-slate-600 dark:text-slate-400">
          Bir kullanıcı adı yaz ve kelime öğrenmeye başla. Şifre gerekmez.
        </p>
        <LoginForm next={safeNext} />
      </div>
    </div>
  );
}
