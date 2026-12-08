"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function InviteForm({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from("invites")
      .insert({ household_id: householdId, email: email.trim().toLowerCase() });
    setMsg(error ? error.message : "Invited. They can now sign in with Google.");
    if (!error) { setEmail(""); router.refresh(); }
  }

  return (
    <form onSubmit={add} className="search">
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Google email to invite" />
      <button className="primary">Invite</button>
      {msg && <p className="muted">{msg}</p>}
    </form>
  );
}
