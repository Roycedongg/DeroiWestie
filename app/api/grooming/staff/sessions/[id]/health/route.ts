import { visitAccess } from "@/lib/grooming/auth";
import { fail, ok, readJson } from "@/lib/grooming/api-helpers";
import { upsertHealthCheck } from "@/lib/grooming/repository";
import { syncGroomingSessionToSquare } from "@/lib/grooming/square-sync";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await visitAccess(id, "visits");
    const body = await readJson(req);
    const healthCheck = await upsertHealthCheck(id, body);
    const squareSync = await syncGroomingSessionToSquare({
      sessionId: id,
      locale: "zh",
      requestUrl: req.url,
    }).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : "Square sync failed",
    }));
    return ok({ healthCheck, squareSync });
  } catch (error) {
    return fail(error);
  }
}
