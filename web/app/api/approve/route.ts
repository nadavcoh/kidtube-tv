import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listVideos, videoDetails, type ItemType } from "@/lib/youtube";

// Approve a video, channel or playlist. The item is inserted as the signed-in
// parent (RLS enforces who may); its videos are written with the service role.
export async function POST(request: Request) {
  const body = await request.json();
  const type = body.type as ItemType;
  const youtubeId = String(body.youtubeId ?? "");
  if (!["video", "channel", "playlist"].includes(type) || !youtubeId) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { data: member } = await supabase
    .from("household_members").select("household_id, role").eq("user_id", user.id).maybeSingle();
  if (!member || member.role === "tv") return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  let videos;
  try {
    videos = type === "video" ? await videoDetails([youtubeId]) : await listVideos(type, youtubeId);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
  const self = type === "video" ? videos[0] : undefined;

  const { data: item, error } = await supabase.from("items").insert({
    household_id: member.household_id,
    type,
    youtube_id: youtubeId,
    title: String(body.title ?? self?.title ?? ""),
    channel_title: body.channelTitle ?? null,
    thumbnail_url: body.thumbnailUrl ?? null,
    playable: self ? self.playable !== false : true,
    unavailable_reason: self?.unavailableReason ?? null,
  }).select("id").single();
  if (error) {
    const duplicate = error.code === "23505";
    return NextResponse.json({ error: duplicate ? "Already approved" : error.message }, { status: duplicate ? 409 : 400 });
  }

  // Newest first. A single video, or the latest ~10 of a channel/playlist,
  // count as just added; the older backlog stays out of Recently added.
  const sorted = [...videos].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const now = Date.now();
  const checked = new Date().toISOString();
  const rows = sorted.map((v, i) => {
    const recent = type === "video" || i < 10;
    return {
      household_id: member.household_id,
      item_id: item.id,
      youtube_video_id: v.youtubeId,
      title: v.title,
      thumbnail_url: v.thumbnailUrl ?? null,
      duration_seconds: v.durationSeconds ?? null,
      published_at: v.publishedAt ?? null,
      playable: v.playable !== false,
      unavailable_reason: v.unavailableReason ?? null,
      last_checked_at: checked,
      show_in_recent: recent,
      added_at: recent ? new Date(now - i).toISOString() : (v.publishedAt ?? checked),
    };
  });
  if (rows.length) {
    const { error: vErr } = await createAdminClient().from("videos").insert(rows);
    if (vErr) return NextResponse.json({ error: vErr.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, videos: rows.length });
}
