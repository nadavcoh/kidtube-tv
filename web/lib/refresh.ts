import { createAdminClient } from "@/lib/supabase/admin";
import { listVideos, videoDetails, type Result } from "@/lib/youtube";

type Item = { id: string; type: "video" | "channel" | "playlist"; youtube_id: string };

/**
 * Re-checks one household: pulls the latest videos of every channel/playlist
 * (new ones are inserted with added_at = now and show in Recently added; known
 * ones only get playability refreshed) and re-checks single approved videos.
 */
export async function refreshHousehold(householdId: string) {
  const admin = createAdminClient();
  const { data: items } = await admin.from("items").select("id,type,youtube_id").eq("household_id", householdId);
  const checked = new Date().toISOString();
  const stats = { items: items?.length ?? 0, videosSeen: 0, flagged: 0, errors: 0 };

  const rowsFor = (item: Item, videos: Result[]) =>
    videos.map((v) => ({
      household_id: householdId,
      item_id: item.id,
      youtube_video_id: v.youtubeId,
      title: v.title,
      thumbnail_url: v.thumbnailUrl ?? null,
      duration_seconds: v.durationSeconds ?? null,
      published_at: v.publishedAt ?? null,
      playable: v.playable !== false,
      unavailable_reason: v.unavailableReason ?? null,
      last_checked_at: checked,
    }));

  // Channels and playlists. The payload leaves out added_at/show_in_recent, so
  // new rows get the defaults and existing rows keep theirs.
  for (const item of (items ?? []) as Item[]) {
    if (item.type === "video") continue;
    try {
      const fresh = await listVideos(item.type, item.youtube_id);
      stats.videosSeen += fresh.length;
      stats.flagged += fresh.filter((v) => v.playable === false).length;
      if (fresh.length) {
        await admin.from("videos").upsert(rowsFor(item, fresh), { onConflict: "item_id,youtube_video_id" });
      }
    } catch (e) {
      stats.errors++;
      // Only a definite "not found" hides the item; quota or network errors do not.
      if ((e as Error).message.includes("404")) {
        await admin.from("items").update({ playable: false, unavailable_reason: "Not found on YouTube" }).eq("id", item.id);
      }
    }
  }

  // Single approved videos, 50 per YouTube call.
  const singles = ((items ?? []) as Item[]).filter((i) => i.type === "video");
  for (let i = 0; i < singles.length; i += 50) {
    const chunk = singles.slice(i, i + 50);
    try {
      const details = new Map((await videoDetails(chunk.map((s) => s.youtube_id))).map((d) => [d.youtubeId, d]));
      for (const s of chunk) {
        const d = details.get(s.youtube_id);
        const playable = d ? d.playable !== false : false;
        const reason = d ? d.unavailableReason ?? null : "Removed from YouTube";
        if (!playable) stats.flagged++;
        await admin.from("items").update({ playable, unavailable_reason: reason }).eq("id", s.id);
        await admin.from("videos").update({ playable, unavailable_reason: reason, last_checked_at: checked }).eq("item_id", s.id);
      }
    } catch {
      stats.errors++;
    }
  }
  return stats;
}
