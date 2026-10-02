import { clientShareUrl, getStaffSessionBundle } from "@/lib/grooming/repository";
import { updateSquareBookingSellerNote } from "@/lib/grooming/square";
import type { GroomingSessionBundle } from "@/lib/grooming/types";

export async function syncGroomingSessionToSquare(input: {
  sessionId: string;
  locale: string;
  requestUrl: string;
}) {
  const bundle = await getStaffSessionBundle(input.sessionId);
  if (!bundle.session.square_booking_id) return { skipped: true, reason: "No Square booking id" };

  const origin = new URL(input.requestUrl).origin;
  const liveUrl = clientShareUrl(input.locale, bundle.session.client_token, input.requestUrl);
  const dogProfileUrl = `${origin}/${input.locale === "en" ? "en" : "zh"}/grooming/dogs/${bundle.dog.id}`;

  await updateSquareBookingSellerNote(
    bundle.session.square_booking_id,
    buildSquareSellerNote(bundle, liveUrl, dogProfileUrl)
  );

  return { synced: true };
}

function buildSquareSellerNote(bundle: GroomingSessionBundle, liveUrl: string, dogProfileUrl: string) {
  const latestUpdate = bundle.updates[bundle.updates.length - 1];
  const health = bundle.healthCheck;

  return [
    "DeRoi grooming record",
    `Dog: ${bundle.dog.name}${bundle.dog.breed ? ` (${bundle.dog.breed})` : ""}`,
    `Owner: ${bundle.customer.name}`,
    `Status: ${bundle.session.status}`,
    `Live link: ${liveUrl}`,
    `Dog profile: ${dogProfileUrl}`,
    `Photos: ${bundle.photos.length}`,
    latestUpdate ? `Latest update: ${latestUpdate.title}` : null,
    health
      ? `Health: ears ${health.ears || "-"}; nails ${health.nails || "-"}; paw pads ${health.paw_pads || "-"}; skin ${health.skin || "-"}`
      : "Health: not recorded yet",
    bundle.session.care_recommendations ? `Care: ${bundle.session.care_recommendations}` : null,
    `Synced: ${new Date().toLocaleString("en-CA", { timeZone: "America/Vancouver" })}`,
  ]
    .filter(Boolean)
    .join("\n");
}
