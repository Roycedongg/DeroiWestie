import { visitAccess } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField } from "@/lib/grooming/api-helpers";
import { addUpdate } from "@/lib/grooming/repository";
import { syncGroomingSessionToSquare } from "@/lib/grooming/square-sync";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await visitAccess(id, "visits");
    const body = await readJson(req);
    const title = stringField(body, "title");
    if (!title) throw new Error("Update title is required");

    const update = await addUpdate({
      sessionId: id,
      title,
      body: typeof body.body === "string" ? body.body : null,
      visibleToClient: body.visibleToClient !== false,
    });

    const squareSync = await syncGroomingSessionToSquare({
      sessionId: id,
      locale: "zh",
      requestUrl: req.url,
    }).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : "Square sync failed",
    }));

    return ok({ update, squareSync });
  } catch (error) {
    return fail(error);
  }
}
