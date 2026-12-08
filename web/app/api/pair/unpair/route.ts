import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Parent: forget the TV. Deleting its user cuts off its access immediately.
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data: member } = await supabase
    .from("household_members").select("household_id, role").eq("user_id", user.id).maybeSingle();
  if (!member || member.role === "tv") return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  const admin = createAdminClient();
  const { data: tvs } = await admin.from("household_members").select("user_id")
    .eq("household_id", member.household_id).eq("role", "tv");
  for (const t of tvs ?? []) await admin.auth.admin.deleteUser(t.user_id);
  return NextResponse.json({ ok: true });
}
