import { clientShareUrl, getStaffSessionBundle } from "@/lib/grooming/repository";
import { isSquareConfigured, updateSquareBookingSellerNote } from "@/lib/grooming/square";
import type { GroomingSessionBundle } from "@/lib/grooming/types";

export async function syncGroomingSessionToSquare(input: {
  sessionId: string;
  locale: string;
  requestUrl: string;
}) {
  if (!isSquareConfigured()) return { skipped: true, reason: "未连接 Square" };
  const bundle = await getStaffSessionBundle(input.sessionId);
  if (!bundle.session.square_booking_id) return { skipped: true, reason: "No Square booking id" };

  const origin = new URL(input.requestUrl).origin;
  const liveUrl = clientShareUrl(input.locale, bundle.session.client_token, input.requestUrl);
  const dogProfileUrl = `${origin}/${input.locale === "en" ? "en" : "zh"}/grooming/staff/dogs/${bundle.dog.id}`;

  await updateSquareBookingSellerNote(
    bundle.session.square_booking_id,
    buildSquareSellerNote(bundle, liveUrl, dogProfileUrl),
  );

  return { synced: true };
}

function buildSquareSellerNote(bundle: GroomingSessionBundle, liveUrl: string, dogProfileUrl: string) {
  return [
    `[DeRoi ${bundle.session.id}]`,
    `Dog: ${bundle.dog.name} · ${bundle.session.status}`,
    `Live: ${liveUrl}`,
    `Profile: ${dogProfileUrl}`,
    "[/DeRoi]",
  ].join("\n");
}
