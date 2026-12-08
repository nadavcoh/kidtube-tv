import { randomBytes, randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Parent: link the code shown on the TV to this household. Creates the TV's own
// read-only user and mints its session; the throwaway password is never stored.
export async function POST(request: Request) {
  const { code } = await request.json();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data: member } = await supabase
    .from("household_members").select("household_id, role").eq("user_id", user.id).maybeSingle();
  if (!member || member.role === "tv") return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  const admin = createAdminClient();
  const { data: s } = await admin.from("pairing_sessions").select("*")
    .eq("code", String(code ?? "").trim().toUpperCase()).maybeSingle();
  if (!s || s.confirmed_at || new Date(s.expires_at) < new Date()) {
    return NextResponse.json({ error: "Code not found or expired" }, { status: 404 });
  }

  // One TV only: remove any earlier TV user (membership cascades).
  const { data: old } = await admin.from("household_members").select("user_id")
    .eq("household_id", member.household_id).eq("role", "tv");
  for (const o of old ?? []) await admin.auth.admin.deleteUser(o.user_id);

  const email = `tv-${randomUUID()}@kidtube.invalid`;
  const password = randomBytes(32).toString("hex");
  const { data: created, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, app_metadata: { kidtube_tv: true },
  });
  if (error || !created.user) return NextResponse.json({ error: error?.message ?? "Could not create TV user" }, { status: 500 });

  const { error: mErr } = await admin.from("household_members")
    .insert({ household_id: member.household_id, user_id: created.user.id, role: "tv" });
  if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });

  const anon = createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data: signed, error: sErr } = await anon.auth.signInWithPassword({ email, password });
  if (sErr || !signed.session) return NextResponse.json({ error: sErr?.message ?? "Sign-in failed" }, { status: 500 });

  await admin.from("pairing_sessions").update({
    household_id: member.household_id,
    tv_user_id: created.user.id,
    confirmed_at: new Date().toISOString(),
    tv_session: { access_token: signed.session.access_token, refresh_token: signed.session.refresh_token },
  }).eq("code", s.code);
  return NextResponse.json({ ok: true });
}
