import DeleteButton from "@/components/DeleteButton";
import RecheckButton from "@/components/RecheckButton";
import { createClient } from "@/lib/supabase/server";

export default async function UnavailablePage() {
  const supabase = await createClient();
  const { data: items } = await supabase.from("items").select("id,type,title,unavailable_reason").eq("playable", false);
  const { data: videos } = await supabase.from("videos").select("id,item_id,title,unavailable_reason").eq("playable", false).limit(100);
  const itemIds = new Set(items?.map((i) => i.id));
  const hiddenVideos = videos?.filter((v) => !itemIds.has(v.item_id)) ?? [];

  return (
    <main>
      <header className="bar"><h1>Unavailable</h1><RecheckButton /></header>
      <p className="muted">These are hidden on the TV because YouTube won&apos;t play them there.</p>
      {!items?.length && !hiddenVideos.length && <p className="muted">Nothing is hidden.</p>}
      <ul className="list">
        {items?.map((i) => (
          <li key={i.id}>
            <div style={{ flex: 1 }}>
              <div dir="auto" className="title">{i.title}</div>
              <div className="muted">{i.type}: {i.unavailable_reason ?? "Unavailable"}</div>
            </div>
            <DeleteButton table="items" column="id" value={i.id} label="Remove" />
          </li>
        ))}
        {hiddenVideos.map((v) => (
          <li key={v.id}>
            <div>
              <div dir="auto" className="title">{v.title}</div>
              <div className="muted">video in a channel or playlist: {v.unavailable_reason ?? "Unavailable"}</div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
