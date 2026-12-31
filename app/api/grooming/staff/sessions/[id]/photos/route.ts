import { visitAccess } from "@/lib/grooming/auth";
import { fail, ok } from "@/lib/grooming/api-helpers";
import { addPhoto } from "@/lib/grooming/repository";
import { syncGroomingSessionToSquare } from "@/lib/grooming/square-sync";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await visitAccess(id, "visits");
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) throw new Error("Photo file is required");
    if (!file.type.startsWith("image/")) throw new Error("Only image uploads are supported");

    const category = String(formData.get("category") || "other");
    const note = String(formData.get("note") || "").trim() || null;
    const visibleToClient = formData.get("visibleToClient") !== "false";

    const photo = await addPhoto({ sessionId: id, file, category, note, visibleToClient });
    const squareSync = await syncGroomingSessionToSquare({
      sessionId: id,
      locale: "zh",
      requestUrl: req.url,
    }).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : "Square sync failed",
    }));
    return ok({ photo, squareSync });
  } catch (error) {
    return fail(error);
  }
}
