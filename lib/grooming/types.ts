export type GroomingStatus =
  "scheduled" | "checked_in" | "in_progress" | "ready" | "completed" | "cancelled";

export type GroomingCustomer = {
  id: string;
  square_customer_id: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type GroomingDog = {
  id: string;
  customer_id: string;
  square_customer_id: string | null;
  name: string;
  breed: string | null;
  age: string | null;
  birthday: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type GroomingSession = {
  staff_ids?:string[];
  collected_at?:string|null;
  id: string;
  dog_id: string;
  customer_id: string;
  square_booking_id: string | null;
  square_customer_id: string | null;
  status: GroomingStatus;
  started_at: string | null;
  completed_at: string | null;
  appointment_at: string | null;
  client_token: string;
  token_expires_at: string | null;
  client_share_enabled: boolean;
  internal_notes: string | null;
  care_recommendations: string | null;
  created_at: string;
  updated_at: string;
};

export type GroomingUpdate = {
  id: string;
  session_id: string;
  status: GroomingStatus | null;
  title: string;
  body: string | null;
  visible_to_client: boolean;
  created_at: string;
};

export type GroomingPhoto = {
  id: string;
  session_id: string;
  storage_path: string;
  category: string;
  note: string | null;
  visible_to_client: boolean;
  created_at: string;
  signed_url?: string | null;
};

export type GroomingHealthCheck = {
  id: string;
  session_id: string;
  ears: string | null;
  nails: string | null;
  paw_pads: string | null;
  skin: string | null;
  teeth: string | null;
  matting: string | null;
  abnormalities: string | null;
  vet_recommendation: string | null;
  visible_to_client: boolean;
  created_at: string;
  updated_at: string;
};

export type GroomingSessionBundle = {
  session: GroomingSession;
  customer: GroomingCustomer;
  dog: GroomingDog;
  updates: GroomingUpdate[];
  photos: GroomingPhoto[];
  healthCheck: GroomingHealthCheck | null;
};

export type GroomingDogProfileSummary = {
  dog: GroomingDog;
  historicalSquareIds?: string[];
  customer: Pick<GroomingCustomer, "id" | "name" | "phone" | "email" | "square_customer_id">;
  sessionCount: number;
  latestSession: Pick<GroomingSession, "id" | "status" | "created_at" | "updated_at"> | null;
  photoCount: number;
};

export type SquareBookingSummary = {
  id: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  startAt: string | null;
  status: string | null;
  serviceName: string | null;
};
