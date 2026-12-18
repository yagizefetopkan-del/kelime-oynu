import { huntData } from "@/lib/hunt/words";

// Kelime listesi değişmez: derlemede bir kez üretilir, tarayıcı da önbelleğe alır.
export const dynamic = "force-static";

export function GET() {
  return Response.json(huntData(), {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
