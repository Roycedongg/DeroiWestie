import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "deroi_grooming_staff";
const MAX_AGE_SECONDS = 60 * 60 * 12;

function secret() {
  return process.env.GROOMING_SESSION_SECRET || "dev-grooming-session-secret";
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  return aBuffer.length === bBuffer.length && timingSafeEqual(aBuffer, bBuffer);
}

export async function createStaffSessionCookie() {
  const issuedAt = String(Date.now());
  const value = `${issuedAt}.${sign(issuedAt)}`;
  const jar = await cookies();
  jar.set(COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearStaffSessionCookie() {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function isStaffAuthenticated() {
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAME)?.value;
  if (!raw) return false;

  const [issuedAt, signature] = raw.split(".");
  if (!issuedAt || !signature || !safeEqual(signature, sign(issuedAt))) return false;

  const ageMs = Date.now() - Number(issuedAt);
  return Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= MAX_AGE_SECONDS * 1000;
}

export async function requireStaff() {
  if (await isStaffAuthenticated()) return;
  throw new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

export function checkAdminPassword(input: unknown) {
  const expected = process.env.GROOMING_ADMIN_PASSWORD;
  return typeof input === "string" && typeof expected === "string" && safeEqual(input, expected);
}
