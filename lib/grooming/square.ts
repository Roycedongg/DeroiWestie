import type { SquareBookingSummary } from "@/lib/grooming/types";
import { randomUUID } from "node:crypto";

const SQUARE_VERSION = process.env.SQUARE_VERSION || "2026-09-16";
const CUSTOMER_ATTRIBUTE_KEY = process.env.SQUARE_DEROI_ATTRIBUTE_KEY || "deroi_grooming_profile";

function squareBaseUrl() {
  return process.env.SQUARE_ENVIRONMENT === "sandbox"
    ? "https://connect.squareupsandbox.com"
    : "https://connect.squareup.com";
}

function squareToken() {
  return process.env.SQUARE_ACCESS_TOKEN?.trim() || "";
}

export function isSquareConfigured() {
  return Boolean(squareToken());
}

async function squareFetch<T>(path: string, init?: RequestInit) {
  const token = squareToken();
  if (!token) throw new Error("Square is not configured");

  const res = await fetch(`${squareBaseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Square-Version": SQUARE_VERSION,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Square API failed: ${res.status}`);
  }

  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

type SquareCustomer = {
  version?: number;
  id?: string;
  given_name?: string;
  family_name?: string;
  company_name?: string;
  nickname?: string;
  email_address?: string;
  phone_number?: string;
};

type SquareBooking = {
  id?: string;
  version?: number;
  customer_id?: string;
  start_at?: string;
  status?: string;
  customer_note?: string;
  seller_note?: string;
  appointment_segments?: Array<{ service_variation_id?: string; duration_minutes?: number }>;
};

export async function listSquareBookingsForDateRange(
  startAtMin: string,
  startAtMax: string,
): Promise<SquareBookingSummary[]> {
  if (!isSquareConfigured()) return [];

  const params = new URLSearchParams({
    start_at_min: startAtMin,
    start_at_max: startAtMax,
    limit: "50",
  });

  const bookings: SquareBooking[] = [];
  do {
    const data = await squareFetch<{ bookings?: SquareBooking[]; cursor?: string }>("/v2/bookings?" + params);
    bookings.push(...(data.bookings || []));
    if (!data.cursor) break;
    params.set("cursor", data.cursor);
  } while (true);

  return Promise.all(
    bookings.map(async (booking) => {
      const customer = booking.customer_id ? await retrieveSquareCustomer(booking.customer_id) : null;
      return {
        id: booking.id || "",
        customerId: booking.customer_id || null,
        customerName: squareCustomerName(customer) || "Square 客户",
        customerPhone: customer?.phone_number || null,
        customerEmail: customer?.email_address || null,
        startAt: booking.start_at || null,
        status: booking.status || null,
        serviceName: booking.customer_note || booking.appointment_segments?.[0]?.service_variation_id || null,
      };
    }),
  );
}

export async function retrieveSquareCustomer(customerId: string) {
  if (!isSquareConfigured()) return null;
  const data = await squareFetch<{ customer?: SquareCustomer }>(`/v2/customers/${customerId}`);
  return data.customer || null;
}

export async function retrieveSquareBooking(bookingId: string) {
  if (!isSquareConfigured()) return null;
  const data = await squareFetch<{ booking?: SquareBooking }>(`/v2/bookings/${bookingId}`);
  return data.booking || null;
}

export async function updateSquareBookingSellerNote(bookingId: string, sellerNote: string) {
  if (!isSquareConfigured()) return { skipped: true };
  const booking = await retrieveSquareBooking(bookingId);
  if (booking?.version == null) throw new Error("Square booking version was not returned");

  const original = booking.seller_note || "";
  const marker = sellerNote.split("\n")[0];
  const start = original.indexOf(marker),
    end = original.indexOf("[/DeRoi]", start);
  const merged =
    start >= 0 && end >= start
      ? original.slice(0, start) + sellerNote + original.slice(end + 8)
      : [original, sellerNote].filter(Boolean).join("\n");
  if (merged.length > 2000) throw Error("Square 原备注较长，已保留原文");
  return squareFetch(`/v2/bookings/${bookingId}`, {
    method: "PUT",
    body: JSON.stringify({
      idempotency_key: randomUUID(),
      booking: {
        version: booking.version,
        seller_note: merged,
      },
    }),
  });
}

export async function upsertSquareProfileLink(input: {
  customerId: string;
  dogId: string;
  dogName: string;
  profileUrl: string;
}) {
  if (!isSquareConfigured()) return { skipped: true };

  return squareFetch(`/v2/customers/${input.customerId}/custom-attributes/${CUSTOMER_ATTRIBUTE_KEY}`, {
    method: "POST",
    body: JSON.stringify({
      custom_attribute: {
        key: CUSTOMER_ATTRIBUTE_KEY,
        value: JSON.stringify({
          dogId: input.dogId,
          dogName: input.dogName,
          profileUrl: input.profileUrl,
          updatedAt: new Date().toISOString(),
        }),
      },
    }),
  });
}

export function squareCustomerName(customer: SquareCustomer | null) {
  if (!customer) return "";
  return (
    [customer.given_name, customer.family_name].filter(Boolean).join(" ") ||
    customer.nickname ||
    customer.company_name ||
    customer.email_address ||
    customer.phone_number ||
    ""
  );
}

export async function customerSearch(q: string) {
  if (q.startsWith("#"))
    return [await retrieveSquareCustomer(encodeURIComponent(q.slice(1)))].filter((x) => !!x);
  const field = q.includes("@") ? "email_address" : /^[+0-9 ().-]+$/.test(q) ? "phone_number" : "given_name";
  if (field === "given_name") {
    const params = new URLSearchParams({ limit: "100" });
    const found: SquareCustomer[] = [];
    for (let i = 0; i < 10; i++) {
      const r = await squareFetch<{ customers?: SquareCustomer[]; cursor?: string }>(
        "/v2/customers?" + params,
      );
      found.push(
        ...(r.customers || []).filter((c) => squareCustomerName(c).toLowerCase().includes(q.toLowerCase())),
      );
      if (!r.cursor || found.length >= 20) break;
      params.set("cursor", r.cursor);
    }
    return found.slice(0, 20);
  }
  const r = await squareFetch<{ customers?: SquareCustomer[] }>("/v2/customers/search", {
    method: "POST",
    body: JSON.stringify({ limit: 20, query: { filter: { [field]: { exact: q } } } }),
  });
  return r.customers || [];
}
export async function updateSquareName(id: string, family_name: string, version: number) {
  return squareFetch("/v2/customers/" + encodeURIComponent(id), {
    method: "PUT",
    body: JSON.stringify({ family_name, version, idempotency_key: randomUUID() }),
  });
}

import { matchReceipt, type SquareReceipt, type MatchedReceipt } from "./payment-match";
import { dayStart, localDay } from "./workspace";

export async function squareReceipts(customer: string, day: string) {
  const params = new URLSearchParams({ begin_time: dayStart(day), end_time: dayStart(day, 1), limit: "100" });
  const receipts: MatchedReceipt[] = [];
  do {
    const result = await squareFetch<{ payments?: SquareReceipt[]; cursor?: string }>(
      "/v2/payments?" + params,
      { signal: AbortSignal.timeout(12000), redirect: "error" },
    ).catch(() => {
      throw Error("Square 付款查询失败，请稍后重试");
    });
    for (const payment of result.payments || []) {
      const match = matchReceipt(payment, customer);
      if (match && localDay(match.at) === day) receipts.push(match);
    }
    if (!result.cursor) break;
    params.set("cursor", result.cursor);
  } while (true);
  return receipts;
}
export async function verifiedReceipt(id: string, customer: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw Error("付款编号无效");
  const r = await squareFetch<{ payment: SquareReceipt }>("/v2/payments/" + id, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  }).catch(() => {
    throw Error("无法核实 Square 实收");
  });
  return r.payment?.id === id ? matchReceipt(r.payment, customer) : null;
}
