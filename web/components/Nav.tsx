"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Library" },
  { href: "/add", label: "Add" },
  { href: "/unavailable", label: "Hidden" },
  { href: "/pair", label: "TV" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  return (
    <nav className="topnav">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>{l.label}</Link>
      ))}
    </nav>
  );
}
