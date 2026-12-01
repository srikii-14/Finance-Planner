import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const item = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), description: z.string().max(300).default(""),
  amount: z.number().positive().max(999999999), type: z.enum(["income", "expense"]),
  category: z.string().min(1).max(80), source: z.enum(["csv", "manual", "recurring"]).default("manual"),
  import_batch_id: z.string().uuid().nullable().optional(),
});
async function signedIn() { const db = await createClient(); const { data: { user } } = await db.auth.getUser(); return { db, user }; }

export async function GET(request: Request) {
  const { db, user } = await signedIn(); if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const month = new URL(request.url).searchParams.get("month"); let range: [string, string] | null = null;
  if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { const [y, m] = month.split("-").map(Number); range = [`${month}-01`, new Date(y, m, 1).toISOString().slice(0, 10)]; }
  const rows = [];
  for (let start = 0; ; start += 1000) {
    let query = db.from("transactions").select("*").order("date", { ascending: false }).range(start, start + 999);
    if (range) query = query.gte("date", range[0]).lt("date", range[1]);
    const { data, error } = await query; if (error) return NextResponse.json({ error: "Could not load transactions." }, { status: 500 });
    rows.push(...(data ?? [])); if (!data || data.length < 1000) break;
  }
  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  const { db, user } = await signedIn(); if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > 5 * 1024 * 1024) return NextResponse.json({ error: "This upload is over the 5 MB limit." }, { status: 413 });
  const parsed = z.object({ rows: z.array(item).min(1).max(5000), checkDuplicates: z.boolean().optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the transaction details and try again.", details: parsed.error.flatten() }, { status: 400 });
  let rows = parsed.data.rows;
  if (parsed.data.checkDuplicates) {
    const dates = rows.map(r => r.date).sort(), keys = new Set<string>();
    for (let start = 0; ; start += 1000) {
      const { data, error } = await db.from("transactions").select("date,description,amount,type").gte("date", dates[0]).lte("date", dates.at(-1)!).range(start, start + 999);
      if (error) return NextResponse.json({ error: "Could not check for duplicate transactions." }, { status: 500 });
      (data ?? []).forEach(x => keys.add(`${x.date}|${x.description}|${Number(x.amount)}|${x.type}`)); if (!data || data.length < 1000) break;
    }
    const seen = new Set<string>();
    rows = rows.filter(x => { const key = `${x.date}|${x.description}|${x.amount}|${x.type}`; if (keys.has(key) || seen.has(key)) return false; seen.add(key); return true; });
  }
  if (!rows.length) return NextResponse.json({ data: [], duplicates: parsed.data.rows.length });
  const { data, error } = await db.from("transactions").insert(rows.map(x => ({ ...x, user_id: user.id }))).select();
  if (error) return NextResponse.json({ error: "Could not save transactions." }, { status: 500 });
  return NextResponse.json({ data, duplicates: parsed.data.rows.length - rows.length }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { db, user } = await signedIn(); if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const parsed = item.partial().extend({ id: z.string().uuid() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the updated transaction." }, { status: 400 });
  const { id, ...values } = parsed.data; const { data, error } = await db.from("transactions").update(values).eq("id", id).select().single();
  if (error) return NextResponse.json({ error: "Could not update that transaction." }, { status: 400 }); return NextResponse.json({ data });
}

export async function DELETE(request: Request) {
  const { db, user } = await signedIn(); if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const url = new URL(request.url), id = url.searchParams.get("id"), batch = url.searchParams.get("batch");
  if (!id && !batch) return NextResponse.json({ error: "Specify a transaction or import batch." }, { status: 400 });
  if ((id && !z.string().uuid().safeParse(id).success) || (batch && !z.string().uuid().safeParse(batch).success)) return NextResponse.json({ error: "That transaction reference is invalid." }, { status: 400 });
  let query = db.from("transactions").delete(); query = id ? query.eq("id", id) : query.eq("import_batch_id", batch!);
  const { error } = await query; if (error) return NextResponse.json({ error: "Could not delete the transaction." }, { status: 500 }); return NextResponse.json({ ok: true });
}
