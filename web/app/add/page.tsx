"use client";

import { useState } from "react";
import Link from "next/link";

type Result = {
  type: "video" | "channel" | "playlist";
  youtubeId: string;
  title: string;
  channelTitle?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  playable?: boolean;
  unavailableReason?: string;
};

const TYPES = [
  { type: "video", label: "Videos" },
  { type: "channel", label: "Channels" },
  { type: "playlist", label: "Playlists" },
] as const;

const fmt = (s?: number) =>
  s == null ? "" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function AddPage() {
  const [type, setType] = useState<Result["type"]>("video");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [status, setStatus] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch(`/api/search?type=${type}&q=${encodeURIComponent(q)}`);
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Search failed");
    setResults(data.results);
  }

  async function approve(r: Result) {
    setStatus((s) => ({ ...s, [r.youtubeId]: "Approving..." }));
    const res = await fetch("/api/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r),
    });
    const data = await res.json();
    setStatus((s) => ({ ...s, [r.youtubeId]: res.ok ? "Approved" : data.error ?? "Failed" }));
  }

  return (
    <main>
      <header className="bar">
        <h1>Add</h1>
        <Link href="/">Library</Link>
      </header>

      <nav className="tabs">
        {TYPES.map((t) => (
          <a key={t.type} href="#" className={t.type === type ? "active" : ""}
             onClick={(e) => { e.preventDefault(); setType(t.type); setResults([]); }}>
            {t.label}
          </a>
        ))}
      </nav>

      <form onSubmit={runSearch} className="search">
        <input dir="auto" value={q} onChange={(e) => setQ(e.target.value)}
               placeholder="Search YouTube or paste a link" />
        <button className="primary" disabled={busy}>{busy ? "..." : "Search"}</button>
      </form>

      {error && <p className="error">{error}</p>}

      <ul className="list">
        {results.map((r) => (
          <li key={`${r.type}-${r.youtubeId}`}>
            {r.thumbnailUrl && <img src={r.thumbnailUrl} alt="" width={96} height={54} />}
            <div style={{ flex: 1 }}>
              <div dir="auto" className="title">{r.title}</div>
              <div dir="auto" className="muted">{[r.channelTitle, fmt(r.durationSeconds)].filter(Boolean).join(" · ")}</div>
              {r.playable === false && <span className="badge">Won't play: {r.unavailableReason}</span>}
            </div>
            {status[r.youtubeId] === "Approved"
              ? <span className="muted">Approved</span>
              : <button onClick={() => approve(r)} disabled={r.playable === false}>{status[r.youtubeId] ?? "Approve"}</button>}
          </li>
        ))}
      </ul>
    </main>
  );
}
