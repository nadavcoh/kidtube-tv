import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { refreshHousehold } from "@/lib/refresh";

// Vercel Cron calls this with "Authorization: Bearer $CRON_SECRET".
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not set" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { data: households } = await createAdminClient().from("households").select("id");
  const results = [];
  for (const h of households ?? []) results.push(await refreshHousehold(h.id));
  return NextResponse.json({ households: results.length, results });
}
