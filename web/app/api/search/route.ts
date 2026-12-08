import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { search, resolveLink, type ItemType } from "@/lib/youtube";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const type = (searchParams.get("type") ?? "video") as ItemType;
  if (!q || !(["video", "channel", "playlist"] as string[]).includes(type)) {
    return NextResponse.json({ results: [] });
  }
  try {
    const link = await resolveLink(q);
    const results = link ? [link] : await search(q, type);
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
