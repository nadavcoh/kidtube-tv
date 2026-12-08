import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { refreshHousehold } from "@/lib/refresh";

// Parent: refresh now (the "Re-check" button).
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data: member } = await supabase.from("household_members").select("household_id, role").eq("user_id", user.id).maybeSingle();
  if (!member || member.role === "tv") return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  return NextResponse.json({ ok: true, ...(await refreshHousehold(member.household_id)) });
}
