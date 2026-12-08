import { createAdminClient } from "@/lib/supabase/admin";
import { json, preflight, safeEqual, sha256 } from "@/lib/pairing";

export const OPTIONS = preflight;

// TV: wait for the parent to confirm; the session is handed over exactly once.
export async function POST(request: Request) {
  const { code, pollSecret } = await request.json();
  const admin = createAdminClient();
  const { data: s } = await admin.from("pairing_sessions").select("*").eq("code", String(code ?? "")).maybeSingle();
  if (!s) return json({ error: "Unknown code" }, 404);
  if (!safeEqual(sha256(String(pollSecret ?? "")), s.poll_secret_hash)) return json({ error: "Forbidden" }, 403);
  if (!s.confirmed_at) {
    return new Date(s.expires_at) < new Date() ? json({ status: "expired" }, 410) : json({ status: "pending" });
  }
  if (!s.tv_session) return json({ status: "delivered" }, 410);
  await admin.from("pairing_sessions").update({ tv_session: null }).eq("code", s.code);
  return json({ status: "paired", session: s.tv_session });
}
