import { GroomingConfigError } from "@/lib/grooming/supabase-rest";

export function json(data: unknown, init?: ResponseInit) {
  return Response.json(data, init);
}

export function ok(data: unknown = {}) {
  return json({ ok: true, ...asObject(data) });
}

export function fail(error: unknown, status = 400) {
  if (error instanceof Response) return error;
  if (error instanceof GroomingConfigError) {
    return json({ ok: false, error: error.message, setupRequired: true }, { status: 503 });
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return json({ ok: false, error: message }, { status });
}

export async function readJson(req: Request) {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function stringField(body: Record<string, unknown>, key: string) {
  const value = body[key];
  return typeof value === "string" ? value.trim() : "";
}

export function optionalStringField(body: Record<string, unknown>, key: string) {
  const value = stringField(body, key);
  return value || null;
}

function asObject(data: unknown) {
  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : { data };
}
