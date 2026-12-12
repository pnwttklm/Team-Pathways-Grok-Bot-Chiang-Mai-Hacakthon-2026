export type LatLng = { lat: number; lng: number };

export type RouteLeg = {
  distanceMeters: number;
  durationSeconds: number;
  geometry: LatLng[];
};

export type PlaceHit = {
  id: string;
  name: string;
  displayName?: string | null;
  lat: number;
  lng: number;
  category?: string | null;
};

export type Evidence = {
  id: string;
  title: string;
  url: string;
  excerpt: string;
  retrievedAt: string;
};

export type PlanResponse = {
  origin: PlaceHit;
  destination: PlaceHit;
  baseline: RouteLeg;
  hidden: { leg: RouteLeg; poi: PlaceHit; extraMinutes: number } | null;
  pois: Array<PlaceHit & { evidenceIds?: string[] }>;
  evidence: Evidence[];
  evidenceLabel: string | null;
  extraMinutesBudget: number;
  routing: string;
};

export type MemoryRecord = {
  id: string;
  ownerId: string;
  journeyId: string;
  placeId: string;
  placeName?: string;
  observedFact: string;
  reflection: string;
  retrieval: "semantic" | "keyword";
  location?: LatLng | null;
  savedAt?: string;
  journalLabel?: string;
};

const DEVICE_KEY = "pathways-device-id";

export function deviceId(): string {
  if (typeof window === "undefined") return "server";
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  window.localStorage.setItem(DEVICE_KEY, created);
  return created;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("X-Pathways-Device", deviceId());
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as {
        detail?: { message?: string } | string;
        error?: { message?: string };
      };
      if (typeof body.detail === "string") message = body.detail;
      else if (body.detail && typeof body.detail === "object" && body.detail.message) {
        message = body.detail.message;
      } else if (body.error?.message) {
        message = body.error.message;
      }
    } catch {
      // Keep the status message.
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export const api = {
  health: () => request<{ status: string; providers: Record<string, boolean> }>("/api/health"),
  search: (query: string) =>
    request<{ places: PlaceHit[] }>("/api/places/search", {
      method: "POST",
      body: JSON.stringify({ query }),
    }),
  plan: (payload: {
    originQuery?: string;
    destinationQuery?: string;
    origin?: LatLng;
    destination?: LatLng;
    extraMinutes: number;
  }) =>
    request<PlanResponse>("/api/routes/plan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createJourney: (payload: Record<string, unknown>, signal?: AbortSignal) =>
    request<{ journeyId: string }>("/api/journeys", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
  event: (payload: Record<string, unknown>) =>
    request<{
      action: string;
      text: string;
      poiId: string | null;
      evidenceIds: string[];
      reason: string;
      sources: Evidence[];
    }>("/api/events", { method: "POST", body: JSON.stringify(payload) }),
  wonder: (payload: Record<string, unknown>, signal?: AbortSignal) =>
    request<{
      answer: string;
      sources: Evidence[];
      uncertain: boolean;
      retrievalLabel: string;
    }>("/api/wonder", { method: "POST", body: JSON.stringify(payload), signal }),
  voiceSession: () =>
    request<{ signedUrl?: string; conversationToken?: string }>("/api/voice/session", {
      method: "POST",
    }),
  memories: (q?: string) =>
    request<{
      memories: MemoryRecord[];
      retrievalLabel: string;
      journalLabel: string;
    }>(`/api/memories${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  saveMemory: (payload: Record<string, unknown>) =>
    request<MemoryRecord>("/api/memories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export function formatMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

export function formatKm(meters: number): string {
  return `${(meters / 1000).toFixed(1)} km`;
}
