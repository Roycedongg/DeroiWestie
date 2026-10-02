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
  startAtMax: string
): Promise<SquareBookingSummary[]> {
  if (!isSquareConfigured()) return [];

  const params = new URLSearchParams({
    start_at_min: startAtMin,
    start_at_max: startAtMax,
    limit: "50",
  });

  const data = await squareFetch<{ bookings?: SquareBooking[] }>(`/v2/bookings?${params.toString()}`);
  const bookings = data.bookings || [];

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
    })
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
  if (!booking?.version) throw new Error("Square booking version was not returned");

  return squareFetch(`/v2/bookings/${bookingId}`, {
    method: "PUT",
    body: JSON.stringify({
      idempotency_key: randomUUID(),
      booking: {
        version: booking.version,
        seller_note: sellerNote.slice(0, 2000),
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

function squareCustomerName(customer: SquareCustomer | null) {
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
