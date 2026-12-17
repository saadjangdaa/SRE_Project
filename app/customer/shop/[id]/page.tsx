import { notFound } from "next/navigation";
import BookingForm from "@/components/BookingForm";
import { requireUser } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";

export default async function ShopPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ services?: string; date?: string; time?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireUser("customer");
  const { data: shop } = await supabase.from("barber_shops").select("*").eq("id", id).maybeSingle();
  if (!shop) notFound();
  const [{ data: services }, { data: reviews }] = await Promise.all([
    supabase.from("services").select("id,name,price,duration_min").eq("shop_id", id).eq("is_active", true),
    supabase.from("reviews").select("id,reviewer_name,rating,comment,created_at").eq("shop_id", id).order("created_at", { ascending: false }).limit(10),
  ]);
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{shop.name}</h1>
        <p className="text-slate-600">{shop.address} · {shop.review_count ? `${shop.avg_rating} ★ (${shop.review_count})` : "No reviews yet"}</p>
        {shop.description && <p className="mt-2 text-sm">{shop.description}</p>}
      </div>
      <BookingForm shopId={id} services={services ?? []} preselect={sp.services?.split(",").filter(Boolean)} presetDate={sp.date} presetTime={sp.time} />
      <section className="space-y-2">
        <h2 className="font-semibold">Reviews</h2>
        {(reviews ?? []).map((r) => (
          <div key={r.id} className="card text-sm"><b>{r.reviewer_name}</b> · {"★".repeat(r.rating)} <span className="text-slate-400">{fmtDateTime(r.created_at)}</span>{r.comment && <p>{r.comment}</p>}</div>
        ))}
      </section>
    </>
  );
}
