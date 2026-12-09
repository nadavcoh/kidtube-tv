import DeleteButton from "@/components/DeleteButton";
import InviteForm from "@/components/InviteForm";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: members } = await supabase.from("household_members").select("user_id, role, household_id");
  const { data: invites } = await supabase.from("invites").select("email");
  const me = members?.find((m) => m.user_id === user?.id);
  const others = members?.filter((m) => m.role === "parent" && m.user_id !== user?.id) ?? [];

  return (
    <main>
      <h1>Settings</h1>
      <p className="muted">Signed in as {user?.email} ({me?.role ?? "no household"})</p>

      <h2>Parents</h2>
      {others.length === 0 && !invites?.length && <p className="muted">Only you so far.</p>}
      <ul className="list">
        {others.map((m) => (
          <li key={m.user_id}>
            <div style={{ flex: 1 }}>Second parent (joined)</div>
            {me?.role === "owner" && <DeleteButton table="household_members" column="user_id" value={m.user_id} label="Remove" />}
          </li>
        ))}
        {invites?.map((i) => (
          <li key={i.email}>
            <div style={{ flex: 1 }}>{i.email} <span className="badge">invited</span></div>
            <DeleteButton table="invites" column="email" value={i.email} label="Cancel" />
          </li>
        ))}
      </ul>
      {me?.role === "owner" && others.length + (invites?.length ?? 0) === 0 && <InviteForm householdId={me.household_id} />}
      <p className="muted">Only you and one partner can sign in. Anyone else is blocked.</p>

      <form action="/auth/signout" method="post"><button>Sign out</button></form>
    </main>
  );
}
