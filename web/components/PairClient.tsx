"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PairClient({ paired, initialCode = "" }: { paired: boolean; initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [msg, setMsg] = useState("");

  async function call(path: string, body?: unknown) {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const data = await res.json();
    setMsg(res.ok ? "Done." : data.error ?? "Failed");
    if (res.ok) { setCode(""); router.refresh(); }
  }

  return (
    <>
      <p>{paired ? "A TV is paired." : "No TV is paired yet."}</p>
      <form onSubmit={(e) => { e.preventDefault(); call("/api/pair/confirm", { code }); }} className="search">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code shown on the TV" maxLength={6} autoCapitalize="characters" />
        <button className="primary">{paired ? "Pair a new TV" : "Pair TV"}</button>
      </form>
      {paired && <button onClick={() => call("/api/pair/unpair")}>Unpair TV</button>}
      {msg && <p className="muted">{msg}</p>}
    </>
  );
}
