import { GROOMING_STORAGE_BUCKET } from "@/lib/grooming/config";

type QueryValue = string | number | boolean | null | undefined;

export class GroomingConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GroomingConfigError";
  }
}

function env(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new GroomingConfigError(`Missing env: ${name}`);
  return value;
}

function supabaseUrl() {
  return env("SUPABASE_URL").replace(/\/$/, "");
}

function serviceRoleKey() {
  return env("SUPABASE_SERVICE_ROLE_KEY");
}

function restUrl(path: string, query?: Record<string, QueryValue>) {
  const url = new URL(`${supabaseUrl()}/rest/v1/${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function headers(extra?: HeadersInit) {
  const key = serviceRoleKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function parseError(res: Response) {
  const text = await res.text();
  try {
    const json = JSON.parse(text) as { message?: string; hint?: string; details?: string };
    return json.message || json.details || json.hint || text;
  } catch {
    return text || res.statusText;
  }
}

export async function sbSelect<T>(
  table: string,
  query?: Record<string, QueryValue>,
  init?: RequestInit
) {
  const res = await fetch(restUrl(table, query), {
    ...init,
    headers: headers(init?.headers),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as T[];
}

export async function sbInsert<T>(table: string, body: Record<string, unknown>) {
  const res = await fetch(restUrl(table), {
    method: "POST",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await parseError(res));
  const rows = (await res.json()) as T[];
  return rows[0];
}

export async function sbUpsert<T>(
  table: string,
  body: Record<string, unknown>,
  onConflict?: string
) {
  const query = onConflict ? { on_conflict: onConflict } : undefined;
  const res = await fetch(restUrl(table, query), {
    method: "POST",
    headers: headers({ Prefer: "resolution=merge-duplicates,return=representation" }),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await parseError(res));
  const rows = (await res.json()) as T[];
  return rows[0];
}

export async function sbPatch<T>(
  table: string,
  query: Record<string, QueryValue>,
  body: Record<string, unknown>
) {
  const res = await fetch(restUrl(table, query), {
    method: "PATCH",
    headers: headers({ Prefer: "return=representation" }),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await parseError(res));
  const rows = (await res.json()) as T[];
  return rows[0];
}

export async function sbDelete(table: string, query: Record<string, QueryValue>) {
  const res = await fetch(restUrl(table, query), {
    method: "DELETE",
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function uploadGroomingObject(path: string, file: File) {
  const key = serviceRoleKey();
  const res = await fetch(
    `${supabaseUrl()}/storage/v1/object/${GROOMING_STORAGE_BUCKET}/${encodeURIComponentPath(path)}`,
    {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "true",
      },
      body: file,
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(await parseError(res));
}

export async function createSignedUrl(path: string, expiresIn = 60 * 60) {
  const res = await fetch(
    `${supabaseUrl()}/storage/v1/object/sign/${GROOMING_STORAGE_BUCKET}/${encodeURIComponentPath(path)}`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ expiresIn }),
      cache: "no-store",
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { signedURL?: string; signedUrl?: string };
  const signedPath = data.signedURL || data.signedUrl;
  if (!signedPath) return null;
  return signedPath.startsWith("http")
    ? signedPath
    : `${supabaseUrl()}/storage/v1${signedPath.startsWith("/") ? signedPath : `/${signedPath}`}`;
}

export async function removeGroomingObjects(paths: string[]) {
  if (paths.length === 0) return;
  const res = await fetch(`${supabaseUrl()}/storage/v1/object/${GROOMING_STORAGE_BUCKET}`, {
    method: "DELETE",
    headers: headers(),
    body: JSON.stringify({ prefixes: paths }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await parseError(res));
}

function encodeURIComponentPath(path: string) {
  return path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}
