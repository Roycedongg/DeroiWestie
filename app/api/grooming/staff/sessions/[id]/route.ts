import { draft } from "@/lib/grooming/delivery";
import { visitAccess } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField } from "@/lib/grooming/api-helpers";
import {
  addUpdate,
  clientShareUrl,
  getStaffSessionBundle,
  updateSessionStatus,
} from "@/lib/grooming/repository";
import { syncGroomingSessionToSquare } from "@/lib/grooming/square-sync";
import type { GroomingStatus } from "@/lib/grooming/types";

const VALID_STATUSES = new Set(["scheduled", "checked_in", "in_progress", "ready", "completed", "cancelled"]);

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const viewer = await visitAccess(id);
    const bundle = await getStaffSessionBundle(id);
    return ok({
      ...bundle,
      owner: viewer.id === "owner",
      shareUrl: clientShareUrl("zh", bundle.session.client_token, req.url),
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const staff = await visitAccess(id, "visits");
    const body = await readJson(req);
    const status = stringField(body, "status");
    if (!VALID_STATUSES.has(status)) throw new Error("Invalid status");

    const session = await updateSessionStatus(
      id,
      status as GroomingStatus,
      typeof body.careRecommendations === "string" ? body.careRecommendations : undefined,
    );

    await addUpdate({
      sessionId: id,
      status: status as GroomingStatus,
      title: statusTitle(status as GroomingStatus),
      body: typeof body.updateBody === "string" ? body.updateBody : null,
      visibleToClient: body.visibleToClient !== false,
    });

    const squareSync = await syncGroomingSessionToSquare({
      sessionId: id,
      locale: "zh",
      requestUrl: req.url,
    }).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : "Square sync failed",
    }));

    const draftReady =
      status === "completed"
        ? await draft(session.client_token, staff.id).then(
            () => true,
            () => false,
          )
        : undefined;
    return ok({ session, squareSync, draftReady });
  } catch (error) {
    return fail(error);
  }
}

function statusTitle(status: GroomingStatus) {
  const labels: Record<GroomingStatus, string> = {
    scheduled: "已预约",
    checked_in: "已到店",
    in_progress: "美容进行中",
    ready: "可以接回",
    completed: "美容完成",
    cancelled: "已取消",
  };
  return labels[status];
}
