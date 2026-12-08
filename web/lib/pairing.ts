import { createHash, randomInt, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

// The TV app calls these routes cross-origin; secrets travel in the body, never cookies.
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: CORS });

export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// No 0/O/1/I/L so the code is easy to read off a TV.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const randomCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
