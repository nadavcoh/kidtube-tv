"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RecheckButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    await fetch("/api/recheck", { method: "POST" });
    setBusy(false);
    router.refresh();
  }
  return <button className="primary" onClick={run} disabled={busy}>{busy ? "Checking..." : "Re-check now"}</button>;
}
