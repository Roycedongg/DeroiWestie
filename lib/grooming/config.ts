export const GROOMING_STORAGE_BUCKET =
  process.env.SUPABASE_GROOMING_BUCKET?.trim() || "grooming-photos";

export function getPublicBaseUrl() {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.VERCEL_URL?.trim() ||
    "http://localhost:3000";

  const withProtocol = raw.startsWith("http") ? raw : `https://${raw}`;
  return withProtocol.endsWith("/") ? withProtocol.slice(0, -1) : withProtocol;
}

export function getGroomingSetupState() {
  const missing = [
    ["SUPABASE_URL", process.env.SUPABASE_URL],
    ["SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY],
    ["GROOMING_ADMIN_PASSWORD", process.env.GROOMING_ADMIN_PASSWORD],
    ["GROOMING_SESSION_SECRET", process.env.GROOMING_SESSION_SECRET],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key);

  return {
    configured: missing.length === 0,
    missing,
  };
}
