import PairClient from "@/components/PairClient";
import { createClient } from "@/lib/supabase/server";

export default async function PairPage() {
  const supabase = await createClient();
  const { count } = await supabase.from("household_members").select("*", { count: "exact", head: true }).eq("role", "tv");
  return (
    <main>
      <h1>TV</h1>
      <p className="muted">Open the app on the TV, then type the code it shows. Pairing a new TV replaces the old one.</p>
      <PairClient paired={(count ?? 0) > 0} />
    </main>
  );
}
