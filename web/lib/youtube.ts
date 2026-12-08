// YouTube Data API helpers. Server-side only: the key never reaches the browser.
const API = "https://www.googleapis.com/youtube/v3";

export type ItemType = "video" | "channel" | "playlist";

export type Result = {
  type: ItemType;
  youtubeId: string;
  title: string;
  channelTitle?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  playable?: boolean;
  unavailableReason?: string;
  publishedAt?: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function yt(path: string, params: Record<string, string>): Promise<any> {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries({ ...params, key: process.env.YOUTUBE_API_KEY! })) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`YouTube API error ${res.status}`);
  return res.json();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const thumb = (s: any) => s?.thumbnails?.medium?.url ?? s?.thumbnails?.default?.url;

function seconds(iso?: string) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso ?? "");
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : undefined;
}

/** Details plus playability (embeddable and public) for up to 50 videos. */
export async function videoDetails(ids: string[]): Promise<Result[]> {
  if (!ids.length) return [];
  const d = await yt("videos", { part: "snippet,contentDetails,status", id: ids.join(","), maxResults: "50" });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return d.items.map((v: any): Result => {
    const embeddable = v.status?.embeddable !== false;
    const isPublic = v.status?.privacyStatus !== "private";
    return {
      type: "video",
      youtubeId: v.id,
      title: v.snippet.title,
      channelTitle: v.snippet.channelTitle,
      thumbnailUrl: thumb(v.snippet),
      durationSeconds: seconds(v.contentDetails?.duration),
      publishedAt: v.snippet.publishedAt,
      playable: embeddable && isPublic,
      unavailableReason: !embeddable ? "Embedding disabled" : !isPublic ? "Private" : undefined,
    };
  });
}

export async function search(q: string, type: ItemType): Promise<Result[]> {
  const d = await yt("search", {
    part: "snippet", q, type, maxResults: "12",
    safeSearch: "strict", regionCode: "IL", relevanceLanguage: "he",
    ...(type === "video" ? { videoEmbeddable: "true" } : {}),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items: any[] = d.items ?? [];
  if (type === "video") return videoDetails(items.map((i) => i.id.videoId));
  return items.map((i): Result => ({
    type,
    youtubeId: type === "channel" ? i.id.channelId : i.id.playlistId,
    title: i.snippet.title,
    channelTitle: type === "playlist" ? i.snippet.channelTitle : undefined,
    thumbnailUrl: thumb(i.snippet),
  }));
}

/** Turns a pasted YouTube link into one result, or null if it is not a link. */
export async function resolveLink(text: string): Promise<Result | null> {
  let u: URL;
  try { u = new URL(text.trim()); } catch { return null; }
  if (!/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) return null;

  const list = u.searchParams.get("list");
  const vid = u.hostname === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? /^\/shorts\/([\w-]+)/.exec(u.pathname)?.[1];
  if (vid && !u.pathname.startsWith("/playlist")) return (await videoDetails([vid]))[0] ?? null;
  if (list) {
    const d = await yt("playlists", { part: "snippet", id: list });
    const p = d.items?.[0];
    return p ? { type: "playlist", youtubeId: list, title: p.snippet.title, channelTitle: p.snippet.channelTitle, thumbnailUrl: thumb(p.snippet) } : null;
  }
  const handle = /^\/(@[^/]+)/.exec(u.pathname)?.[1];
  const chId = /^\/channel\/(UC[\w-]+)/.exec(u.pathname)?.[1];
  if (handle || chId) {
    const d = await yt("channels", { part: "snippet", ...(handle ? { forHandle: handle } : { id: chId! }) });
    const c = d.items?.[0];
    return c ? { type: "channel", youtubeId: c.id, title: c.snippet.title, thumbnailUrl: thumb(c.snippet) } : null;
  }
  return null;
}

/** Latest videos (up to 50) of a channel's uploads or of a playlist, with playability. */
export async function listVideos(type: "channel" | "playlist", id: string): Promise<Result[]> {
  const playlistId = type === "channel" ? `UU${id.slice(2)}` : id;
  const d = await yt("playlistItems", { part: "contentDetails", playlistId, maxResults: "50" });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return videoDetails((d.items ?? []).map((i: any) => i.contentDetails.videoId));
}
