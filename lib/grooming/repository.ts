import { randomBytes, randomUUID } from "node:crypto";
import {
  createSignedUrl,
  removeGroomingObjects,
  sbDelete,
  sbInsert,
  sbPatch,
  sbSelect,
  sbUpsert,
  uploadGroomingObject,
} from "@/lib/grooming/supabase-rest";
import type {
  GroomingCustomer,
  GroomingDog,
  GroomingHealthCheck,
  GroomingPhoto,
  GroomingSession,
  GroomingSessionBundle,
  GroomingStatus,
  GroomingUpdate,
  GroomingDogProfileSummary,
} from "@/lib/grooming/types";
import { getPublicBaseUrl } from "@/lib/grooming/config";

const PUBLIC_SELECT = "id,dog_id,customer_id,square_booking_id,square_customer_id,status,started_at,completed_at,appointment_at,client_token,token_expires_at,client_share_enabled,care_recommendations,created_at,updated_at";

export function createClientToken() {
  return randomBytes(32).toString("base64url");
}

export function clientShareUrl(locale: string, token: string, requestUrl?: string) {
  const origin = requestUrl ? new URL(requestUrl).origin : getPublicBaseUrl();
  return `${origin}/${locale === "en" ? "en" : "zh"}/grooming/live/${token}`;
}

export async function listDashboardSessions() {
  const sessions = await sbSelect<GroomingSession>("grooming_sessions", {
    select: "*",
    order: "created_at.desc",
    limit: 40,
  });

  const bundles = await Promise.all(
    sessions.map(async (session) => ({
      session,
      customer: await getCustomer(session.customer_id),
      dog: await getDog(session.dog_id),
    }))
  );

  return bundles;
}

export async function getCustomer(id: string) {
  const rows = await sbSelect<GroomingCustomer>("grooming_customers", {
    select: "*",
    id: `eq.${id}`,
    limit: 1,
  });
  if (!rows[0]) throw new Error("Customer not found");
  return rows[0];
}

export async function getDog(id: string) {
  const rows = await sbSelect<GroomingDog>("grooming_dogs", {
    select: "*",
    id: `eq.${id}`,
    limit: 1,
  });
  if (!rows[0]) throw new Error("Dog not found");
  return rows[0];
}

export async function listDogs() {
  return sbSelect<GroomingDog>("grooming_dogs", {
    select: "*",
    order: "updated_at.desc",
    limit: 200,
  });
}

export async function listDogProfileSummaries(): Promise<GroomingDogProfileSummary[]> {
  const dogs = await listDogs();

  return Promise.all(
    dogs.map(async (dog) => {
      const [customer, sessions] = await Promise.all([
        getCustomer(dog.customer_id),
        sbSelect<GroomingSession>("grooming_sessions", {
          select: "id,status,created_at,updated_at,dog_id,customer_id,square_booking_id,square_customer_id,started_at,completed_at,appointment_at,client_token,token_expires_at,client_share_enabled,internal_notes,care_recommendations",
          dog_id: `eq.${dog.id}`,
          order: "created_at.desc",
        }),
      ]);

      const photoCounts = await Promise.all(
        sessions.map((session) =>
          sbSelect<GroomingPhoto>("grooming_photos", {
            select: "id",
            session_id: `eq.${session.id}`,
          })
        )
      );

      return {
        dog,
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
        },
        sessionCount: sessions.length,
        latestSession: sessions[0]
          ? {
              id: sessions[0].id,
              status: sessions[0].status,
              created_at: sessions[0].created_at,
              updated_at: sessions[0].updated_at,
            }
          : null,
        photoCount: photoCounts.reduce((total, rows) => total + rows.length, 0),
      };
    })
  );
}

export async function createGroomingSession(input: {
  existingDogId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  dogName: string;
  dogBreed?: string | null;
  dogAge?: string | null;
  squareCustomerId?: string | null;
  squareBookingId?: string | null;
  appointmentAt?: string | null;
  internalNotes?: string | null;
}) {
  if (input.squareBookingId) {
    const existingSession = await getSessionBySquareBookingId(input.squareBookingId);
    if (existingSession) {
      return {
        session: existingSession,
        customer: await getCustomer(existingSession.customer_id),
        dog: await getDog(existingSession.dog_id),
        existing: true,
      };
    }
  }

  const matchedExistingDogId =
    input.existingDogId ||
    (await findSingleExistingDogId({
      squareCustomerId: input.squareCustomerId,
      email: input.customerEmail,
      phone: input.customerPhone,
    }));

  if (matchedExistingDogId) {
    const dog = await getDog(matchedExistingDogId);
    const customer = await getCustomer(dog.customer_id);
    const session = await createSessionForDog({
      dog,
      customer,
      squareCustomerId: input.squareCustomerId || dog.square_customer_id || customer.square_customer_id,
      squareBookingId: input.squareBookingId,
      appointmentAt: input.appointmentAt,
      internalNotes: input.internalNotes,
    });
    await addInitialUpdate(session.id);
    return { session, customer, dog, existing: false };
  }

  const customer = await sbUpsert<GroomingCustomer>(
    "grooming_customers",
    {
      square_customer_id: input.squareCustomerId || null,
      name: input.customerName,
      phone: input.customerPhone || null,
      email: input.customerEmail || null,
    },
    input.squareCustomerId ? "square_customer_id" : undefined
  );

  const dog = await sbInsert<GroomingDog>("grooming_dogs", {
    customer_id: customer.id,
    square_customer_id: input.squareCustomerId || null,
    name: input.dogName,
    breed: input.dogBreed || null,
    age: input.dogAge || null,
  });

  const session = await createSessionForDog({
    dog,
    customer,
    squareCustomerId: input.squareCustomerId,
    squareBookingId: input.squareBookingId,
    appointmentAt: input.appointmentAt,
    internalNotes: input.internalNotes,
  });

  await addInitialUpdate(session.id);

  return { session, customer, dog, existing: false };
}

export async function getSessionBySquareBookingId(squareBookingId: string) {
  const rows = await sbSelect<GroomingSession>("grooming_sessions", {
    select: "*",
    square_booking_id: `eq.${squareBookingId}`,
    order: "created_at.desc",
    limit: 1,
  });
  return rows[0] || null;
}

async function findSingleExistingDogId(input: {
  squareCustomerId?: string | null;
  email?: string | null;
  phone?: string | null;
}) {
  const dogs = await listDogProfileSummaries();
  const squareCustomerId = input.squareCustomerId?.trim();
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);

  const matches = dogs.filter((item) => {
    if (squareCustomerId && item.dog.square_customer_id === squareCustomerId) return true;
    if (email && normalizeEmail(item.customer.email) === email) return true;
    if (phone && normalizePhone(item.customer.phone) === phone) return true;
    return false;
  });

  return matches.length === 1 ? matches[0].dog.id : null;
}

async function createSessionForDog(input: {
  dog: GroomingDog;
  customer: GroomingCustomer;
  squareCustomerId?: string | null;
  squareBookingId?: string | null;
  appointmentAt?: string | null;
  internalNotes?: string | null;
}) {
  return sbInsert<GroomingSession>("grooming_sessions", {
    dog_id: input.dog.id,
    customer_id: input.customer.id,
    square_booking_id: input.squareBookingId || null,
    square_customer_id: input.squareCustomerId || null,
    appointment_at: input.appointmentAt || null,
    client_token: createClientToken(),
    token_expires_at: null,
    internal_notes: input.internalNotes || null,
  });
}

async function addInitialUpdate(sessionId: string) {
  return sbInsert<GroomingUpdate>("grooming_updates", {
    session_id: sessionId,
    status: "scheduled",
    title: "已建立美容档案",
    body: "美容师会在到店后更新实时进程。",
    visible_to_client: true,
  });
}

export async function getStaffSessionBundle(id: string): Promise<GroomingSessionBundle> {
  const session = await getSessionById(id, true);
  const [customer, dog, updates, photos, healthRows] = await Promise.all([
    getCustomer(session.customer_id),
    getDog(session.dog_id),
    sbSelect<GroomingUpdate>("grooming_updates", {
      select: "*",
      session_id: `eq.${id}`,
      order: "created_at.asc",
    }),
    listPhotos(id, false),
    sbSelect<GroomingHealthCheck>("grooming_health_checks", {
      select: "*",
      session_id: `eq.${id}`,
      limit: 1,
    }),
  ]);

  return { session, customer, dog, updates, photos, healthCheck: healthRows[0] || null };
}

export async function getPublicSessionBundle(token: string): Promise<GroomingSessionBundle> {
  const rows = await sbSelect<GroomingSession>("grooming_sessions", {
    select: PUBLIC_SELECT,
    client_token: `eq.${token}`,
    client_share_enabled: "eq.true",
    limit: 1,
  });
  const session = rows[0];
  if (!session) throw new Error("Grooming session not found");
  if (session.token_expires_at && new Date(session.token_expires_at).getTime() < Date.now()) {
    throw new Error("This grooming link has expired");
  }

  const [customer, dog, updates, photos, healthRows] = await Promise.all([
    getCustomer(session.customer_id),
    getDog(session.dog_id),
    sbSelect<GroomingUpdate>("grooming_updates", {
      select: "*",
      session_id: `eq.${session.id}`,
      visible_to_client: "eq.true",
      order: "created_at.asc",
    }),
    listPhotos(session.id, true),
    sbSelect<GroomingHealthCheck>("grooming_health_checks", {
      select: "*",
      session_id: `eq.${session.id}`,
      visible_to_client: "eq.true",
      limit: 1,
    }),
  ]);

  return {
    session: { ...session, internal_notes: null },
    customer: { ...customer, phone: null, email: null, notes: null },
    dog,
    updates,
    photos,
    healthCheck: healthRows[0] || null,
  };
}

export async function getSessionById(id: string, includePrivateFields = false) {
  const rows = await sbSelect<GroomingSession>("grooming_sessions", {
    select: includePrivateFields ? "*" : PUBLIC_SELECT,
    id: `eq.${id}`,
    limit: 1,
  });
  if (!rows[0]) throw new Error("Grooming session not found");
  return rows[0];
}

export async function updateSessionStatus(id: string, status: GroomingStatus, careRecommendations?: string | null) {
  const patch: Record<string, unknown> = { status };
  if (status === "in_progress" || status === "checked_in") patch.started_at = new Date().toISOString();
  if (status === "completed") patch.completed_at = new Date().toISOString();
  if (careRecommendations !== undefined) patch.care_recommendations = careRecommendations;
  return sbPatch<GroomingSession>("grooming_sessions", { id: `eq.${id}` }, patch);
}

export async function addUpdate(input: {
  sessionId: string;
  status?: GroomingStatus | null;
  title: string;
  body?: string | null;
  visibleToClient: boolean;
}) {
  return sbInsert<GroomingUpdate>("grooming_updates", {
    session_id: input.sessionId,
    status: input.status || null,
    title: input.title,
    body: input.body || null,
    visible_to_client: input.visibleToClient,
  });
}

export async function upsertHealthCheck(sessionId: string, input: Record<string, unknown>) {
  return sbUpsert<GroomingHealthCheck>(
    "grooming_health_checks",
    {
      session_id: sessionId,
      ears: asNullableString(input.ears),
      nails: asNullableString(input.nails),
      paw_pads: asNullableString(input.paw_pads),
      skin: asNullableString(input.skin),
      teeth: asNullableString(input.teeth),
      matting: asNullableString(input.matting),
      abnormalities: asNullableString(input.abnormalities),
      vet_recommendation: asNullableString(input.vet_recommendation),
      visible_to_client: input.visible_to_client !== false,
    },
    "session_id"
  );
}

export async function addPhoto(input: {
  sessionId: string;
  file: File;
  category: string;
  note?: string | null;
  visibleToClient: boolean;
}) {
  const extension = extensionFromFile(input.file);
  const storagePath = `${input.sessionId}/${Date.now()}-${randomUUID()}${extension}`;
  await uploadGroomingObject(storagePath, input.file);
  const photo = await sbInsert<GroomingPhoto>("grooming_photos", {
    session_id: input.sessionId,
    storage_path: storagePath,
    category: input.category,
    note: input.note || null,
    visible_to_client: input.visibleToClient,
  });
  return {
    ...photo,
    signed_url: await createSignedUrl(photo.storage_path),
  };
}

export async function listPhotos(sessionId: string, publicOnly: boolean) {
  const photos = await sbSelect<GroomingPhoto>("grooming_photos", {
    select: "*",
    session_id: `eq.${sessionId}`,
    ...(publicOnly ? { visible_to_client: "eq.true" } : {}),
    order: "created_at.asc",
  });

  return Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      signed_url: await createSignedUrl(photo.storage_path),
    }))
  );
}

export async function getDogProfile(dogId: string) {
  const dog = await getDog(dogId);
  const customer = await getCustomer(dog.customer_id);
  const sessions = await sbSelect<GroomingSession>("grooming_sessions", {
    select: "*",
    dog_id: `eq.${dogId}`,
    order: "created_at.desc",
  });
  const bundles = await Promise.all(sessions.map((session) => getStaffSessionBundle(session.id)));
  return { dog, customer, sessions: bundles };
}

export async function deleteDogProfile(dogId: string) {
  const dog = await getDog(dogId);
  const sessions = await sbSelect<GroomingSession>("grooming_sessions", {
    select: "*",
    dog_id: `eq.${dogId}`,
  });

  const photoRows = await Promise.all(
    sessions.map((session) =>
      sbSelect<GroomingPhoto>("grooming_photos", {
        select: "*",
        session_id: `eq.${session.id}`,
      })
    )
  );
  const storagePaths = photoRows.flat().map((photo) => photo.storage_path);
  await removeGroomingObjects(storagePaths).catch(() => undefined);

  await sbDelete("grooming_dogs", { id: `eq.${dogId}` });
  return { dog, deletedSessions: sessions.length, deletedPhotos: storagePaths.length };
}

function asNullableString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeEmail(value?: string | null) {
  return value?.trim().toLowerCase() || "";
}

function normalizePhone(value?: string | null) {
  return value?.replace(/\D/g, "") || "";
}

function extensionFromFile(file: File) {
  const name = file.name || "";
  const match = name.match(/\.[a-z0-9]+$/i);
  if (match) return match[0].toLowerCase();
  if (file.type === "image/png") return ".png";
  if (file.type === "image/webp") return ".webp";
  return ".jpg";
}
