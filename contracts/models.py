from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field


class BuzzAction(str, Enum):
    SILENT = "silent"
    NUDGE = "nudge"
    EXPLAIN = "explain"
    SUGGEST_REROUTE = "suggest_reroute"
    CONNECT_MEMORY = "connect_memory"


class EventType(str, Enum):
    GPS = "gps"
    REPLAY = "replay"
    USER_QUESTION = "user_question"
    MUTE = "mute"
    UNMUTE = "unmute"


class RouteMode(str, Enum):
    FAST_TRACK = "fast_track"
    HIDDEN_DISCOVERIES = "hidden_discoveries"
    SLOW_PEACEFUL = "slow_peaceful"
    SURPRISE_ME = "surprise_me"


class ApiErrorBody(BaseModel):
    code: str
    message: str
    retryable: bool


class ApiError(BaseModel):
    error: ApiErrorBody


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: Literal["pathways-api"]
    providers: dict[str, bool]


class LatLng(BaseModel):
    lat: float
    lng: float


class RouteLeg(BaseModel):
    distanceMeters: float
    durationSeconds: float
    geometry: list[LatLng]


class ScoreRoutesRequest(BaseModel):
    origin: LatLng
    destination: LatLng
    baseline: RouteLeg
    candidateLegs: list[RouteLeg]
    interests: list[str]
    extraMinutes: float = Field(ge=0)


class JourneyCreateRequest(BaseModel):
    selectedRoute: RouteLeg
    mode: RouteMode
    origin: LatLng
    destination: LatLng


class LocationEventRequest(BaseModel):
    journeyId: str
    eventId: str
    type: EventType
    location: LatLng
    accuracyMeters: float
    timestamp: str


class BuzzActionResponse(BaseModel):
    action: BuzzAction
    text: str
    poiId: str | None
    evidenceIds: list[str]
    reason: str


class WonderRequest(BaseModel):
    journeyId: str
    question: str = Field(min_length=1, max_length=1200)
    placeId: str | None = None
    imageBase64: str | None = Field(default=None, max_length=2_800_000)
    priorAnswer: str | None = Field(default=None, max_length=3000)
    memoryId: str | None = Field(default=None, max_length=100)


class Evidence(BaseModel):
    id: str
    title: str
    url: str
    excerpt: str
    retrievedAt: str


class WonderResponse(BaseModel):
    answer: str
    sources: list[Evidence]
    uncertain: bool
    suggestedAction: BuzzAction


class VoiceSessionResponse(BaseModel):
    signedUrl: str | None = None
    conversationToken: str | None = None


class MemorySaveRequest(BaseModel):
    journeyId: str
    placeId: str
    observedFact: str
    reflection: str
    evidenceIds: list[str]
    photoStorageId: str | None = None


class MemoryRecord(BaseModel):
    id: str
    ownerId: str
    journeyId: str
    placeId: str
    observedFact: str
    reflection: str
    retrieval: Literal["semantic", "keyword"]
