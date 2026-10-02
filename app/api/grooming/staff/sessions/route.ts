import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField, optionalStringField } from "@/lib/grooming/api-helpers";
import { clientShareUrl, createGroomingSession } from "@/lib/grooming/repository";
import { upsertSquareProfileLink } from "@/lib/grooming/square";
import { syncGroomingSessionToSquare } from "@/lib/grooming/square-sync";

export async function POST(req: Request) {
  try {
    await requireStaff();
    const body = await readJson(req);

    const customerName = stringField(body, "customerName");
    const dogName = stringField(body, "dogName");
    const existingDogId = optionalStringField(body, "existingDogId");
    if (!existingDogId && (!customerName || !dogName)) {
      throw new Error("Customer name and dog name are required when creating a new dog profile");
    }

    const created = await createGroomingSession({
      existingDogId,
      customerName,
      dogName,
      customerPhone: optionalStringField(body, "customerPhone"),
      customerEmail: optionalStringField(body, "customerEmail"),
      dogBreed: optionalStringField(body, "dogBreed"),
      dogAge: optionalStringField(body, "dogAge"),
      squareCustomerId: optionalStringField(body, "squareCustomerId"),
      squareBookingId: optionalStringField(body, "squareBookingId"),
      appointmentAt: optionalStringField(body, "appointmentAt"),
      internalNotes: optionalStringField(body, "internalNotes"),
    });

    const locale = stringField(body, "locale") || "zh";
    const shareUrl = clientShareUrl(locale, created.session.client_token, req.url);

    if (!created.existing && created.customer.square_customer_id) {
      await upsertSquareProfileLink({
        customerId: created.customer.square_customer_id,
        dogId: created.dog.id,
        dogName: created.dog.name,
        profileUrl: shareUrl,
      }).catch(() => null);
    }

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
    return fail(error);
  }
}
