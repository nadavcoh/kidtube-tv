import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { json, preflight, randomCode, sha256 } from "@/lib/pairing";

export const OPTIONS = preflight;

// TV: ask for a pairing code (valid 10 minutes) and a secret only the TV knows.
export async function POST() {
  const admin = createAdminClient();
  await admin.from("pairing_sessions").delete().lt("expires_at", new Date().toISOString());
  const { count } = await admin.from("pairing_sessions").select("*", { count: "exact", head: true });
  if ((count ?? 0) >= 50) return json({ error: "Busy, try again later" }, 429);

  const pollSecret = randomBytes(24).toString("hex");
  for (let i = 0; i < 5; i++) {
    const code = randomCode();
    const { error } = await admin.from("pairing_sessions").insert({
      code,
      poll_secret_hash: sha256(pollSecret),
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
    if (!error) return json({ code, pollSecret, expiresIn: 600 });
  }
  return json({ error: "Could not create a code" }, 500);
}
