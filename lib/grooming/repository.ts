import { matchProfiles, type Visit } from "@/lib/grooming/workspace";
import { randomBytes, randomUUID } from "node:crypto";
import {
  createSignedUrl,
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

const PUBLIC_SELECT =
  "id,dog_id,customer_id,square_booking_id,square_customer_id,status,started_at,completed_at,appointment_at,client_token,token_expires_at,client_share_enabled,care_recommendations,created_at,updated_at";

export function createClientToken() {
  return randomBytes(32).toString("base64url");
}

export function clientShareUrl(locale: string, token: string, requestUrl?: string) {
  const origin = requestUrl ? new URL(requestUrl).origin : getPublicBaseUrl();
  return `${origin}/${locale === "en" ? "en" : "zh"}/grooming/live/${token}`;
}

async function readPages<T>(
  table: string,
  select: string,
  order: string,
  filters: Record<string, string> = {},
) {
  const rows: T[] = [];
  for (;;) {
    const batch = await sbSelect<T>(table, { select, order, ...filters, limit: 500, offset: rows.length });
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}

export async function listDashboardSessions() {
  type Row = Visit["session"] & Pick<Visit, "customer" | "dog">;
  const rows = await readPages<Row>(
    "grooming_sessions",
    "id,status,created_at,appointment_at,square_booking_id,customer:grooming_customers(id,name),dog:grooming_dogs(id,name,breed)",
    "created_at.desc,id.desc",
  );
  return rows.map(({ dog, customer, ...session }) => ({ dog, customer, session }));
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

export async function updateDogProfile(input: {
  dogId: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerNotes?: string | null;
  dogName: string;
  dogBreed?: string | null;
  dogAge?: string | null;
  dogNotes?: string | null;
}) {
  const dog = await getDog(input.dogId);
  const customer = await sbPatch<GroomingCustomer>(
    "grooming_customers",
    { id: `eq.${dog.customer_id}` },
    {
      name: input.customerName,
      phone: input.customerPhone,
      email: input.customerEmail,
      notes: input.customerNotes,
    },
  );
  const updatedDog = await sbPatch<GroomingDog>(
    "grooming_dogs",
    { id: `eq.${input.dogId}` },
    {
      name: input.dogName,
      breed: input.dogBreed,
      age: input.dogAge,
      notes: input.dogNotes,
    },
  );
  if (!customer || !updatedDog) throw new Error("资料已变更，请刷新后检查档案。");
  return { customer, dog: updatedDog };
}

export async function listDogProfileSummaries(): Promise<GroomingDogProfileSummary[]> {
  type DogRow = GroomingDog & Pick<GroomingDogProfileSummary, "customer">;
  type Row = NonNullable<GroomingDogProfileSummary["latestSession"]> & {
    dog_id: string;
    square_customer_id: string | null;
    photos: { count: number }[];
  };
  const [dogs, sessions] = await Promise.all([
    readPages<DogRow>(
      "grooming_dogs",
      "*,customer:grooming_customers(id,name,email,phone,square_customer_id)",
      "updated_at.desc,id.desc",
    ),
    readPages<Row>(
      "grooming_sessions",
      "id,dog_id,square_customer_id,status,created_at,updated_at,photos:grooming_photos(count)",
      "created_at.desc,id.desc",
    ),
  ]);
  const summaries = new Map<string, GroomingDogProfileSummary>();
  for (const { customer, ...dog } of dogs)
    if (!("archived_at" in dog && dog.archived_at))
      summaries.set(dog.id, { dog, customer, sessionCount: 0, photoCount: 0, latestSession: null });
  for (const { dog_id, square_customer_id, photos, ...session } of sessions) {
    const summary = summaries.get(dog_id);
    if (!summary) continue;
    if (square_customer_id) {
      const ids = (summary.historicalSquareIds ??= []);
      if (!ids.includes(square_customer_id)) ids.push(square_customer_id);
    }
    summary.latestSession ??= session;
    summary.sessionCount++;
    summary.photoCount += photos[0]?.count || 0;
  }
  return [...summaries.values()];
}

const identityConflict = "Square ID 与现有档案不一致，请核对主人和预约。原有关联不会被覆盖。";

type ProfileIdentity = {
  id: string;
  square_customer_id: string | null;
  customer: GroomingDogProfileSummary["customer"];
};

async function findProfiles(input: {
  squareCustomerId?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
}) {
  const [rows, visits] = await Promise.all([
    readPages<ProfileIdentity>(
      "grooming_dogs",
      "id,square_customer_id,customer:grooming_customers(id,name,phone,email,square_customer_id)",
      "id",
    ),
    input.squareCustomerId
      ? readPages<{ dog_id: string; square_customer_id: string }>(
          "grooming_sessions",
          "dog_id,square_customer_id",
          "id",
          { square_customer_id: "not.is.null" },
        )
      : [],
  ]);
  const history = new Map<string, Set<string>>();
  for (const visit of visits) {
    const ids = history.get(visit.dog_id) ?? new Set<string>();
    ids.add(visit.square_customer_id);
    history.set(visit.dog_id, ids);
  }
  const profiles = rows.map(({ customer, ...dog }) => ({
    customer,
    dog,
    historicalSquareIds: Array.from(history.get(dog.id) ?? []),
  }));
  return matchProfiles(profiles, {
    squareCustomerId: input.squareCustomerId,
    phone: input.customerPhone,
    email: input.customerEmail,
  });
}

// The unique customer ID is the ownership claim. Only fill missing links, never replace an ID.
// Retrying an interrupted write safely finishes any remaining dogs.
export async function linkSquareOwner(customer: GroomingCustomer, squareId: string) {
  if (customer.square_customer_id && customer.square_customer_id !== squareId)
    throw new Error(identityConflict);
  const siblings = await readPages<Pick<GroomingDog, "id" | "square_customer_id">>(
    "grooming_dogs",
    "id,square_customer_id",
    "id",
    { customer_id: `eq.${customer.id}` },
  );
  if (siblings.some((dog) => dog.square_customer_id && dog.square_customer_id !== squareId))
    throw new Error(identityConflict);
  const patch = { square_customer_id: squareId };
  if (!customer.square_customer_id) {
    const linked = await sbPatch<GroomingCustomer>(
      "grooming_customers",
      { id: `eq.${customer.id}`, square_customer_id: "is.null", updated_at: `eq.${customer.updated_at}` },
      patch,
    );
    if (!linked) throw new Error("主人档案已更新，请刷新后重新确认。");
    customer = linked;
  }
  if (siblings.some((dog) => !dog.square_customer_id)) {
    const linked = await sbPatch<GroomingDog>(
      "grooming_dogs",
      { customer_id: `eq.${customer.id}`, square_customer_id: "is.null" },
      patch,
    );
    if (!linked) throw new Error("狗狗档案已更新，请刷新后重试。");
  }
  return customer;
}

export async function createGroomingSession(input: {
  staffId?: string;
  confirmConflict?: boolean;
  existingDogId?: string | null;
  newDog?: boolean;
  ownerId?: string | null;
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
  const previous =
    input.squareBookingId && input.existingDogId
      ? await getSessionBySquareBookingId(input.squareBookingId, input.existingDogId)
      : null;
  const squareId = input.squareCustomerId || previous?.square_customer_id;
  if (
    previous &&
    ((input.existingDogId && previous.dog_id !== input.existingDogId) ||
      (previous.square_customer_id && squareId !== previous.square_customer_id))
  ) {
    throw new Error(identityConflict);
  }

  let dogId = previous?.dog_id || input.existingDogId;
  let ownerId = input.ownerId;
  if (squareId || (!dogId && !input.newDog)) {
    const profile = await findProfiles({ ...input, squareCustomerId: squareId });
    if (profile.blocked) throw new Error(identityConflict);
    if (profile.conflicts.length && !input.confirmConflict && !previous)
      throw new Error("联系方式匹配到其他 Square 客人，请核对后确认。");
    const { matches } = profile;
    if (!dogId && !input.newDog) {
      if (matches.length > 1) throw new Error("请先选择本次美容的狗狗。");
      dogId = matches[0]?.dog.id;
    }
    if (squareId) {
      if (dogId && !previous && !matches.some(({ dog }) => dog.id === dogId))
        throw new Error(identityConflict);
      if (ownerId && !matches.some(({ customer }) => customer.id === ownerId))
        throw new Error(identityConflict);
      const linked = await sbSelect<GroomingCustomer>("grooming_customers", {
        select: "*",
        square_customer_id: `eq.${squareId}`,
        limit: 1,
      });
      const linkedOwner = linked[0]?.id || (profile.exact ? matches[0]?.customer.id : null);
      const targetOwner =
        previous?.customer_id || matches.find(({ dog }) => dog.id === dogId)?.customer.id || ownerId;
      if (linkedOwner && targetOwner && linkedOwner !== targetOwner) throw new Error(identityConflict);
      ownerId = targetOwner || linkedOwner;
    }
  }

  let dog = dogId ? await getDog(dogId) : null;
  if (dog && ownerId && dog.customer_id !== ownerId) throw new Error(identityConflict);
  ownerId = dog?.customer_id || ownerId;
  let customer = ownerId
    ? await getCustomer(ownerId)
    : await sbInsert<GroomingCustomer>("grooming_customers", {
        square_customer_id: squareId || null,
        name: input.customerName,
        phone: input.customerPhone || null,
        email: input.customerEmail || null,
      });
  if (squareId && ownerId) {
    customer = await linkSquareOwner(customer, squareId);
    if (dog) dog = { ...dog, square_customer_id: squareId };
  }
  if (
    dog?.square_customer_id &&
    customer.square_customer_id &&
    dog.square_customer_id !== customer.square_customer_id
  )
    throw new Error(identityConflict);
  const customerId = customer.square_customer_id || dog?.square_customer_id || null;
  if (!dog) {
    dog = await sbInsert<GroomingDog>("grooming_dogs", {
      customer_id: customer.id,
      square_customer_id: customerId,
      name: input.dogName,
      breed: input.dogBreed || null,
      age: input.dogAge || null,
    });
  }
  if (previous) {
    const session =
      squareId && !previous.square_customer_id
        ? await sbPatch<GroomingSession>(
            "grooming_sessions",
            { id: `eq.${previous.id}`, square_customer_id: "is.null" },
            { square_customer_id: squareId },
          )
        : previous;
    if (!session) throw new Error("预约已更新，请刷新后重试。");
    return { session, customer, dog, existing: true };
  }

  if (input.squareBookingId && input.appointmentAt && squareId && input.existingDogId) {
    const candidates = await sbSelect<GroomingSession>("grooming_sessions", {
      dog_id: "eq." + dog.id,
      customer_id: "eq." + customer.id,
      square_booking_id: "is.null",
      appointment_at: "eq." + input.appointmentAt,
      status: "neq.cancelled",
    });
    if (candidates.length) throw Error("存在可能重复的手动记录，请先在工作台核对关联。");
  }
  const session = await createSessionForDog({
    dog,
    customer,
    squareCustomerId: customerId,
    staffId: input.staffId,
    squareBookingId: input.squareBookingId,
    appointmentAt: input.appointmentAt,
    internalNotes: input.internalNotes,
  });
  await addInitialUpdate(session.id);
  return { session, customer, dog, existing: false };
}

export async function getSessionBySquareBookingId(squareBookingId: string, dogId: string) {
  const rows = await sbSelect<GroomingSession>("grooming_sessions", {
    select: "*",
    square_booking_id: `eq.${squareBookingId}`,
    status: "neq.cancelled",
    dog_id: "eq." + dogId,
    order: "created_at.desc",
    limit: 1,
  });
  return rows[0] || null;
}

async function createSessionForDog(input: {
  staffId?: string;
  dog: GroomingDog;
  customer: GroomingCustomer;
  squareCustomerId?: string | null;
  squareBookingId?: string | null;
  appointmentAt?: string | null;
  internalNotes?: string | null;
}) {
  return sbInsert<GroomingSession>("grooming_sessions", {
    ...(input.staffId && input.staffId !== "owner" ? { staff_ids: [input.staffId] } : {}),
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

export async function getPublicSessionBundle(
  token: string,
  { completedOnly = false } = {},
): Promise<GroomingSessionBundle> {
  const rows = await sbSelect<GroomingSession>("grooming_sessions", {
    select: PUBLIC_SELECT,
    client_token: `eq.${token}`,
    client_share_enabled: "eq.true",
    ...(completedOnly ? { status: "eq.completed" } : {}),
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
    session: { ...session, square_booking_id: null, square_customer_id: null, internal_notes: null },
    customer: { ...customer, square_customer_id: null, phone: null, email: null, notes: null },
    dog: { ...dog, square_customer_id: null, notes: null },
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

type NoteEdit = { original: string; value: string };

// Keep staff notes out of the client timeline and the Square seller note.
export async function updateStaffNotes(id: string, edits: { request?: NoteEdit; habits?: NoteEdit }) {
  const session = await getSessionById(id, true);
  const dog = edits.habits ? await getDog(session.dog_id) : null;
  const conflict = "备注已被其他人修改，请先复制草稿，刷新页面后再保存。";
  function needsWrite(edit: NoteEdit | undefined, current: string | null | undefined) {
    if (!edit || edit.value === (current ?? "")) return false;
    if (edit.original !== (current ?? "")) throw new Error(conflict);
    return true;
  }

  const writeRequest = needsWrite(edits.request, session.internal_notes);
  const writeHabits = needsWrite(edits.habits, dog?.notes);
  if (writeRequest) {
    const saved = await sbPatch<GroomingSession>(
      "grooming_sessions",
      { id: `eq.${id}`, updated_at: `eq.${session.updated_at}` },
      { internal_notes: edits.request?.value || null },
    );
    if (!saved) throw new Error(conflict);
  }
  if (writeHabits && dog) {
    try {
      const saved = await sbPatch<GroomingDog>(
        "grooming_dogs",
        { id: `eq.${dog.id}`, updated_at: `eq.${dog.updated_at}` },
        { notes: edits.habits?.value || null },
      );
      if (!saved) throw new Error(conflict);
    } catch (error) {
      if (!writeRequest) throw error;
      throw new Error("美容需求已保存，狗狗习惯未保存，请重试。");
    }
  }
}

export async function updateSessionStatus(
  id: string,
  status: GroomingStatus,
  careRecommendations?: string | null,
) {
  const patch: Record<string, unknown> = { status };
  const current = await getSessionById(id);
  if (status === "scheduled") patch.started_at = null;
  if (!current.started_at && (status === "checked_in" || status === "in_progress"))
    patch.started_at = new Date().toISOString();
  patch.completed_at = status === "completed" ? current.completed_at || new Date().toISOString() : null;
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
    "session_id",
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
    })),
  );
}

export async function getDogProfile(dogId: string) {
  const dog = await getDog(dogId);
  const customer = await getCustomer(dog.customer_id);
  type History = {
    id: string;
    status: GroomingStatus;
    created_at: string;
    updates: { count: number }[];
    photos: { count: number }[];
    healthCheck: { id: string } | null;
  };
  const rows = await readPages<History>(
    "grooming_sessions",
    "id,status,created_at,updates:grooming_updates(count),photos:grooming_photos(count),healthCheck:grooming_health_checks(id)",
    "created_at.desc,id.desc",
    { dog_id: "eq." + dogId },
  );
  const bundles = rows.map(({ updates, photos, healthCheck, ...session }) => ({
    session,
    updateCount: updates[0]?.count || 0,
    photoCount: photos[0]?.count || 0,
    healthCheck,
  }));
  return { dog, customer, sessions: bundles };
}

export async function deleteDogProfile(dogId: string) {
  const dog = await getDog(dogId);
  const sessions = await sbSelect<GroomingSession>("grooming_sessions", {
    select: "*",
    dog_id: `eq.${dogId}`,
  });

  if (sessions.length) {
    await sbPatch("grooming_dogs", { id: "eq." + dogId }, { archived_at: new Date().toISOString() });
    return { dog, archived: true, deletedSessions: 0, deletedPhotos: 0 };
  }
  await sbDelete("grooming_dogs", { id: "eq." + dogId });
  return { dog, deletedSessions: 0, deletedPhotos: 0 };
}

function asNullableString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function extensionFromFile(file: File) {
  const name = file.name || "";
  const match = name.match(/\.[a-z0-9]+$/i);
  if (match) return match[0].toLowerCase();
  if (file.type === "image/png") return ".png";
  if (file.type === "image/webp") return ".webp";
  return ".jpg";
}
