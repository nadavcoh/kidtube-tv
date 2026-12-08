import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const TABS = [
  { type: "video", label: "Videos" },
  { type: "channel", label: "Channels" },
  { type: "playlist", label: "Playlists" },
] as const;

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const active = TABS.find((t) => t.type === type) ?? TABS[0];

  const supabase = await createClient();
  const { data: items, error } = await supabase
    .from("items")
    .select("id,title,channel_title,thumbnail_url,playable,unavailable_reason")
    .eq("type", active.type)
    .order("approved_at", { ascending: false });

  return (
    <main>
      <header className="bar">
        <h1>Library</h1>
        <Link href="/add">Add</Link>
        <form action="/auth/signout" method="post">
          <button>Sign out</button>
        </form>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <Link key={t.type} href={`/?type=${t.type}`} className={t.type === active.type ? "active" : ""}>
            {t.label}
          </Link>
        ))}
      </nav>

      {error && <p className="error">Could not load: {error.message}</p>}
      {!error && items?.length === 0 && <p className="muted">Nothing approved here yet.</p>}

      <ul className="list">
        {items?.map((item) => (
          <li key={item.id}>
            {item.thumbnail_url && <img src={item.thumbnail_url} alt="" width={96} height={54} />}
            <div>
              <div dir="auto" className="title">{item.title}</div>
              {item.channel_title && <div dir="auto" className="muted">{item.channel_title}</div>}
              {!item.playable && <span className="badge">Unavailable{item.unavailable_reason ? `: ${item.unavailable_reason}` : ""}</span>}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
