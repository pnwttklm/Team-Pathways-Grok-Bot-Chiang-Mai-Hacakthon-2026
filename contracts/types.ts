export type BuzzAction =
  | "silent"
  | "nudge"
  | "explain"
  | "suggest_reroute"
  | "connect_memory";

export type EventType = "gps" | "replay" | "user_question" | "mute" | "unmute";

export type RouteMode =
  | "fast_track"
  | "hidden_discoveries"
  | "slow_peaceful"
  | "surprise_me";

export type LiveRouteMode = "fast_track" | "hidden_discoveries";

export type ApiError = {
  error: {
    code: string;
    message: string;
    retryable: boolean;
  };
};

export type HealthResponse = {
  status: "ok";
  service: "pathways-api";
  providers: Record<string, boolean>;
};

export type LatLng = {
  lat: number;
  lng: number;
};

export type RouteLeg = {
  distanceMeters: number;
  durationSeconds: number;
  geometry: LatLng[];
};

export type ScoreRoutesRequest = {
  origin: LatLng;
  destination: LatLng;
  baseline: RouteLeg;
  candidateLegs: RouteLeg[];
  interests: string[];
  extraMinutes: number;
};

export type JourneyCreateRequest = {
  selectedRoute: RouteLeg;
  mode: RouteMode;
  origin: LatLng;
  destination: LatLng;
};

export type LocationEventRequest = {
  journeyId: string;
  eventId: string;
  type: EventType;
  location: LatLng;
  accuracyMeters: number;
  timestamp: string;
};

export type BuzzActionResponse = {
  action: BuzzAction;
  text: string;
  poiId: string | null;
  evidenceIds: string[];
  reason: string;
};

export type WonderRequest = {
  journeyId: string;
  question: string;
  placeId?: string;
  imageBase64?: string;
  priorAnswer?: string;
  memoryId?: string;
};

export type Evidence = {
  id: string;
  title: string;
  url: string;
  excerpt: string;
  retrievedAt: string;
};

export type WonderResponse = {
  answer: string;
  sources: Evidence[];
  uncertain: boolean;
  suggestedAction: BuzzAction;
};

export type VoiceSessionResponse = {
  signedUrl?: string;
  conversationToken?: string;
};

export type MemorySaveRequest = {
  journeyId: string;
  placeId: string;
  observedFact: string;
  reflection: string;
  evidenceIds: string[];
  photoStorageId?: string;
};

export type MemoryRecord = {
  id: string;
  ownerId: string;
  journeyId: string;
  placeId: string;
  observedFact: string;
  reflection: string;
  retrieval: "semantic" | "keyword";
};
