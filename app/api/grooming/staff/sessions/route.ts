import { requireStaff, checkAssignment } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField, optionalStringField } from "@/lib/grooming/api-helpers";
import { clientShareUrl, createGroomingSession } from "@/lib/grooming/repository";
import { isSquareConfigured, retrieveSquareBooking } from "@/lib/grooming/square";
import { syncGroomingSessionToSquare } from "@/lib/grooming/square-sync";

export async function POST(req: Request) {
  try {
    const staff = await requireStaff("visits");
    const body = await readJson(req);

    const customerName = stringField(body, "customerName");
    const dogName = stringField(body, "dogName");
    const existingDogId = optionalStringField(body, "existingDogId");
    if (!existingDogId && (!customerName || !dogName)) {
      throw new Error("Customer name and dog name are required when creating a new dog profile");
    }

    const squareBookingId = optionalStringField(body, "squareBookingId");
    let squareCustomerId = optionalStringField(body, "squareCustomerId");
    if (staff.id !== "owner" && !squareBookingId && squareCustomerId) throw Error("请店主核对 Square 关联");
    let appointmentAt = optionalStringField(body, "appointmentAt");
    if (squareBookingId && isSquareConfigured()) {
      const booking = await retrieveSquareBooking(squareBookingId).catch(() => null);
      if (!booking || booking.id !== squareBookingId)
        throw new Error("暂时无法核对 Square 预约，请刷新后重试。");
      if (squareCustomerId && squareCustomerId !== booking.customer_id)
        throw new Error("Square 预约的客人已变更，请刷新后重新选择。");
      if (/CANCEL|DECLINED|NO_SHOW/.test(booking.status || "")) throw Error("预约已取消");
      appointmentAt = booking.start_at || null;
      squareCustomerId = booking.customer_id || null;
    }
    const created = await createGroomingSession({
      staffId: staff.id,
      confirmConflict: body.confirmConflict === true,
      existingDogId,
      newDog: body.newDog === true,
      ownerId: body.newDog === true ? optionalStringField(body, "ownerId") : null,
      customerName,
      dogName,
      customerPhone: optionalStringField(body, "customerPhone"),
      customerEmail: optionalStringField(body, "customerEmail"),
      dogBreed: optionalStringField(body, "dogBreed"),
      dogAge: optionalStringField(body, "dogAge"),
      squareCustomerId,
      squareBookingId,
      appointmentAt,
      internalNotes: optionalStringField(body, "internalNotes"),
    });

    await checkAssignment(staff, created.session.id);
    const locale = stringField(body, "locale") || "zh";
    const shareUrl = clientShareUrl(locale, created.session.client_token, req.url);

    const squareSync = created.existing
      ? { skipped: true, reason: "Square booking already has a grooming session" }
      : await syncGroomingSessionToSquare({
          sessionId: created.session.id,
          locale,
          requestUrl: req.url,
        }).catch((error: unknown) => ({
          error: error instanceof Error ? error.message : "Square sync failed",
        }));

    return ok({ ...created, shareUrl, squareSync });
  } catch (error) {
    if (error instanceof Error && error.message.includes("grooming_customers_square_customer_id_key"))
      return fail(new Error("该 Square ID 已关联其他主人，请刷新后重新核对。"), 409);
    return fail(error);
  }
}
