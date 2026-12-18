import type { Metadata } from "next";
import Link from "next/link";
import { ItemForm } from "@/components/admin/ItemForm";
import { isAdmin } from "@/lib/auth";
import { getItems } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";

export const metadata: Metadata = { title: "Yeni öğe" };

export default async function NewItemPage() {
  if (!(await isAdmin())) return null;
  await ensureContent();
  const topics = Array.from(new Set(getItems().map((i) => i.topic).filter((t): t is string => Boolean(t)))).sort();

  return (
    <div className="space-y-4">
      <Link href="/admin/content" className="link text-sm">
        ← İçerik listesi
      </Link>
      <h1 className="text-2xl font-bold">Yeni öğe</h1>
      <div className="card">
        <ItemForm item={null} topics={topics} />
      </div>
    </div>
  );
}
