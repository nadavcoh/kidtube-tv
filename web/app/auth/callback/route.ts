import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// OAuth return: swap the code for a session. A sign-up the database rejects
// (not invited) comes back here with an error_description.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
  }
  const message = searchParams.get("error_description") ?? "Sign-in failed";
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
}
