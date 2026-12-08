import { createAdminClient } from "@/lib/supabase/admin";
import { json, preflight } from "@/lib/pairing";
import { refreshHousehold } from "@/lib/refresh";

export const OPTIONS = preflight;

// TV: refresh the household when the app launches. Authenticated with the TV's
// own access token; skipped if the household was refreshed in the last 15 minutes.
export async function POST(request: Request) {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const admin = createAdminClient();
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: "Unauthorized" }, 401);
  const { data: member } = await admin.from("household_members").select("household_id").eq("user_id", user.id).maybeSingle();
  if (!member) return json({ error: "Forbidden" }, 403);

  const { data: latest } = await admin.from("videos").select("last_checked_at")
    .eq("household_id", member.household_id).order("last_checked_at", { ascending: false, nullsFirst: false }).limit(1);
  const last = latest?.[0]?.last_checked_at;
  if (last && Date.now() - new Date(last).getTime() < 15 * 60_000) return json({ skipped: true });

  return json({ ok: true, ...(await refreshHousehold(member.household_id)) });
}
