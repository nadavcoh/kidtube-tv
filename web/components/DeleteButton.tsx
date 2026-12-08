"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Deletes one row under the signed-in parent's RLS, then refreshes the page.
export default function DeleteButton({ table, column, value, label }: {
  table: "invites" | "household_members" | "items"; column: string; value: string; label: string;
}) {
  const router = useRouter();
  async function run() {
    await createClient().from(table).delete().eq(column, value);
    router.refresh();
  }
  return <button onClick={run}>{label}</button>;
}
