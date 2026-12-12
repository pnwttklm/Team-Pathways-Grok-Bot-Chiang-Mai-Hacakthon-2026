"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ConversationProvider,
  useConversation,
} from "@elevenlabs/react";
import {
  api,
  type Evidence,
  type LatLng,
  type MemoryRecord,
  type PlanResponse,
  type RouteLeg,
} from "@/lib/api";

const MapCanvas = dynamic(() => import("./MapCanvas"), { ssr: false });

type Screen =
  | "splash"
  | "wander"
  | "walk"
  | "wonder"
  | "story"
  | "save"
  | "memory"
  | "detail"
  | "future"
  | "pause";

const DEMO_ORIGIN = "Tha Phae Gate, Chiang Mai";
const DEMO_DEST = "Khao Soi Khun Yai, Chiang Mai";
const WANDER_PAD = { top: 188, bottom: 372, left: 32, right: 32 };

const NAV_ICONS = [
  "M3 18Q9 6 15 12T21 3M3 18l5 1M21 3l-1 5",
  "M12 2v4M12 18v4M2 12h4M18 12h4",
  "M12 20S3 15 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 7-9 12-9 12Z",
];

function legClock(leg: RouteLeg) {
  return {
    minutes: String(Math.max(1, Math.round(leg.durationSeconds / 60))),
    km: (leg.distanceMeters / 1000).toFixed(1),
  };
}

function WanderRoute({
  title,
  subtitle,
  selected,
  disabled,
  minutes,
  detail,
  label,
  onClick,
}: {
  title: string;
  subtitle: string;
  selected?: boolean;
  disabled?: boolean;
  minutes?: string;
  detail?: string;
  label?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      className={`wander-route${selected ? " is-selected" : ""}${disabled ? " is-disabled" : ""}`}
    >
      <span className="wander-dot" />
      <span>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
      {label ? (
        <span className="wander-time wander-label">{label}</span>
      ) : (
        <span className="wander-time">
          {minutes}
          {detail ? <small>{detail}</small> : null}
        </span>
      )}
    </button>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="mt-3 min-h-11 w-full border-[1.8px] border-ink bg-transparent px-4 py-2.5 font-hand text-[18px] font-semibold text-purple disabled:opacity-40"
      style={{
        borderRadius: "27px 31px 26px 29px / 24px 26px 29px 25px",
        transform: "rotate(-0.7deg)",
      }}
    >
      {children}
    </button>
  );
}

function Chip({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-chip border border-line px-3 text-left text-[13px] text-purple"
    >
      {children}
    </button>
  );
}

function Orb() {
  return (
    <div
      aria-hidden
      className="grid h-[39px] w-[39px] shrink-0 place-items-center border-[1.8px] border-purple bg-green text-[22px] text-purple"
      style={{ borderRadius: "47% 52% 48% 45%", transform: "rotate(-6deg)" }}
    >
      ✧
    </div>
  );
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read the photo."));
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.72);
      URL.revokeObjectURL(url);
      resolve(data);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the photo."));
    };
    image.src = url;
  });
}

function sampleRoute(route: RouteLeg | null, index: number): LatLng | null {
  if (!route?.geometry?.length) return null;
  const clamped = Math.max(0, Math.min(index, route.geometry.length - 1));
  return route.geometry[clamped];
}

function useMounted() {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

function AppShell() {
  const mounted = useMounted();
  const [screen, setScreen] = useState<Screen>("splash");
  const [originQuery, setOriginQuery] = useState(DEMO_ORIGIN);
  const [destQuery, setDestQuery] = useState(DEMO_DEST);
  const [gpsDenied, setGpsDenied] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [mode, setMode] = useState<"fast_track" | "hidden_discoveries">("fast_track");
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [replay, setReplay] = useState(false);

  const [user, setUser] = useState<LatLng | null>(null);
  const [nudge, setNudge] = useState<{ text: string; sources: Evidence[] } | null>(null);
  const [later, setLater] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [question, setQuestion] = useState("What is this, and why is it here?");
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<Evidence[]>([]);
  const [asking, setAsking] = useState(false);
  const [reflection, setReflection] = useState("");
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<MemoryRecord | null>(null);
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [journalLabel, setJournalLabel] = useState("");
  const [recallText, setRecallText] = useState("");
  const [answerUncertain, setAnswerUncertain] = useState(false);
  const [recalling, setRecalling] = useState(false);
  const [stopOpen, setStopOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const [voiceLabel, setVoiceLabel] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [textTurn, setTextTurn] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const planRequest = useRef("");

  const conversation = useConversation({
    onMessage: (payload) => {
      if (payload.message) setCaption(payload.message);
    },
    onDisconnect: () => setVoiceLabel("Conversation ended"),
    onError: () => setVoiceLabel("Voice fallback · use text"),
  });

  useEffect(() => {
    if (screen !== "wonder") return;
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [screen]);

  const { status: voiceStatus, endSession } = conversation;
  useEffect(() => {
    if (screen !== "walk" && screen !== "story" && voiceStatus === "connected") {
      void endSession();
    }
  }, [screen, voiceStatus, endSession]);

  const selectedRoute = useMemo(() => {
    if (!plan) return null;
    if (mode === "hidden_discoveries" && plan.hidden) return plan.hidden.leg;
    return plan.baseline;
  }, [plan, mode]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const loadMemories = useCallback(async (query?: string) => {
    try {
      const result = await api.memories(query);
      setMemories(result.memories);
      setJournalLabel(result.journalLabel);
      return result.memories;
    } catch {
      let rows: MemoryRecord[] = [];
      try {
        rows = JSON.parse(window.localStorage.getItem("pathways-memories") || "[]");
      } catch { /* No readable backup on this device. */ }
      const matched = rows.filter(row => !query || [row.placeName, row.placeId, row.reflection, row.observedFact]
        .join(" ").toLowerCase().includes(query.toLowerCase()));
      setMemories(matched);
      setJournalLabel("Device backup · journal offline");
      return matched;
    }
  }, []);

  const sendEvent = useCallback(
    async (type: "gps" | "replay" | "mute" | "unmute", location: LatLng, accuracy: number) => {
      if (!journeyId) return;
      try {
        const result = await api.event({
          journeyId,
          eventId: crypto.randomUUID(),
          type,
          location,
          accuracyMeters: accuracy,
          timestamp: new Date().toISOString(),
        });
        if (result.action === "nudge" && result.text) {
          setNudge({ text: result.text, sources: result.sources || [] });
          setLater(false);
        }
      } catch {
        // Keep walking even if an event is rejected.
      }
    },
    [journeyId],
  );

  useEffect(() => {
    if (screen !== "walk" || replay) return;
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        const next = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUser(next);
        void sendEvent("gps", next, position.coords.accuracy || 25);
      },
      () => setGpsDenied(true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [screen, replay, sendEvent]);

  async function findPathways(overrides?: { originQuery?: string; origin?: LatLng }) {
    const query = overrides?.originQuery ?? originQuery;
    const point = overrides?.origin ?? (query === "Current location" ? user : undefined);
    const requestKey = planRequest.current;
    setPlan(null);
    setPlanning(true);
    setPlanError(null);
    try {
      const result = await api.plan({
        originQuery: query === "Current location" ? undefined : query,
        destinationQuery: destQuery,
        origin: point || undefined,
        extraMinutes: 15,
      });
      if (requestKey !== planRequest.current) return;
      setPlan(result);
      setMode("fast_track");
    } catch (error) {
      if (requestKey !== planRequest.current) return;
      setPlan(null);
      setPlanError(error instanceof Error ? error.message : "We couldn't find a walking path. Try another place.");
    } finally {
      if (requestKey === planRequest.current) setPlanning(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setGpsDenied(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        setGpsDenied(false);
        setUser(point);
        setOriginQuery("Current location");
        planRequest.current = `Current location\n${destQuery.trim()}`;
        void findPathways({ originQuery: "Current location", origin: point });
      },
      () => setGpsDenied(true),
    );
  }

  function refreshPlan() {
    const key = `${originQuery.trim()}\n${destQuery.trim()}`;
    if (!originQuery.trim() || !destQuery.trim() || planRequest.current === key) return;
    planRequest.current = key;
    void findPathways();
  }

  useEffect(() => {
    if (screen !== "wander") return;
    refreshPlan();
    // Plan once when Wander opens. Editing a place replans on blur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  async function startWalk() {
    if (!plan || !selectedRoute) {
      setPlanError("We couldn't find a walking path. Try another place.");
      return;
    }
    if (mode === "hidden_discoveries" && !plan.hidden) return;
    if (starting) return;
    setStarting(true);
    try {
      const created = await api.createJourney({
        selectedRoute,
        mode,
        origin: { lat: plan.origin.lat, lng: plan.origin.lng },
        destination: { lat: plan.destination.lat, lng: plan.destination.lng },
        originName: plan.origin.name,
        destinationName: plan.destination.name,
        baseline: plan.baseline,
        pois: mode === "hidden_discoveries" ? plan.pois : [],
        evidence: plan.evidence,
      });
      setJourneyId(created.journeyId);
      setReplay(false);

      setMuted(false);
      setPhoto(null);
      setAnswer(null);
      setCaption("");
      setReflection("");
      setSources([]);
      setStopOpen(false);
      setNudge(null);
      setScreen("walk");
    } catch {
      setPlanError("Buzz couldn’t start the walk. Try starting again.");
    } finally {
      setStarting(false);
    }
  }

  async function enableCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (!videoRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current?.getTracks().forEach(track => track.stop());
      setPhoto(null);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setCameraError("Camera permission denied. Upload a photo instead.");
    }
  }

  async function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      fileRef.current?.click();
      return;
    }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setPhoto(canvas.toDataURL("image/jpeg", 0.72));
    streamRef.current?.getTracks().forEach(track => track.stop());
  }

  const currentPlace = mode === "hidden_discoveries" ? plan?.pois[0] || plan?.destination : plan?.destination;

  async function askBuzz(turn = question, followUp = false) {
    if (!journeyId || !turn.trim() || asking) return;
    setAsking(true);
    try {
      const result = await api.wonder({
        journeyId,
        question: turn.trim(),
        priorAnswer: followUp ? answer?.slice(0, 3000) : undefined,
        placeId: currentPlace?.id,
        imageBase64: photo || undefined,
      });
      setAnswer(result.answer);
      setAnswerUncertain(result.uncertain);
      setSources(result.sources);
      if (followUp) setTextTurn("");
      setScreen("story");
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : "Could not ask Buzz.");
      setSources([]);
      setScreen("story");
    } finally {
      setAsking(false);
    }
  }

  async function startVoice() {
    if (conversation.status !== "disconnected") return;
    setVoiceLabel(null);
    try {
      setVoiceLabel("Connecting to Buzz…");
      const session = await api.voiceSession();
      if (session.conversationToken) {
        await conversation.startSession({
          conversationToken: session.conversationToken,
          connectionType: "webrtc",
        });
        conversation.sendContextualUpdate(JSON.stringify({place: currentPlace?.name, previousAnswer: answer}));
        setVoiceLabel("Talking with Buzz");
        return;
      }
      if (session.signedUrl) {
        await conversation.startSession({
          signedUrl: session.signedUrl,
          connectionType: "websocket",
        });
        conversation.sendContextualUpdate(JSON.stringify({place: currentPlace?.name, previousAnswer: answer}));
        setVoiceLabel("Talking with Buzz");
        return;
      }
      throw new Error("no session");
    } catch {
      setVoiceLabel("Voice fallback · use text");
    }
  }

  async function readAloud() {
    if (!answer || reading) return;
    setReading(true);
    try {
      const response = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: answer.slice(0, 800) }),
      });
      if (!response.ok) throw new Error();
      const audio = new Audio(URL.createObjectURL(await response.blob()));
      playbackRef.current = audio;
      if (!document.getElementById("read-buzz-answer")) {
        URL.revokeObjectURL(audio.src);
        setReading(false);
        return;
      }
      audio.onended = () => { URL.revokeObjectURL(audio.src); setReading(false); };
      await audio.play();
      setVoiceLabel("Voice fallback · reading aloud");
    } catch {
      setVoiceLabel("Voice fallback · text only");
      setReading(false);
    }
  }

  useEffect(() => {
    if (screen !== "story") return;
    return () => {
      const audio = playbackRef.current;
      if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); }
      playbackRef.current = null;
      setReading(false);
    };
  }, [screen]);

  async function saveMoment() {
    if (!journeyId || !reflection.trim() || saving) return;
    setSaving(true);
    try {
      const record = await api.saveMemory({
        journeyId,
        placeId: currentPlace?.id || "unknown",
        placeName: currentPlace?.name,
        observedFact: answer || "A detail noticed on the walk.",
        reflection: reflection.trim(),
        evidenceIds: sources.map((source) => source.id),
        location: currentPlace ? { lat: currentPlace.lat, lng: currentPlace.lng } : undefined,
      });
      const next = [record, ...memories];
      setMemories(next);
      setJournalLabel(record.journalLabel || "");
      let photoStored = true;
      try {
        const previous: MemoryRecord[] = JSON.parse(window.localStorage.getItem("pathways-memories") || "[]");
        const backup = [record, ...previous.filter(row => row.id !== record.id)];
        window.localStorage.setItem("pathways-memories", JSON.stringify(backup));
        if (photo) {
          const stored = { ...JSON.parse(window.localStorage.getItem("pathways-photos") || "{}"), [record.id]: photo };
          setPhotos(stored);
          window.localStorage.setItem("pathways-photos", JSON.stringify(stored));
        }
      } catch { photoStored = false; }
      showToast(photoStored ? "Saved to our memories" : "Reflection saved · device backup is full");
      setScreen("memory");
    } catch {
      showToast("Couldn’t save the reflection. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function recall(turn = "What do you remember about this stop?") {
    if (!selectedMemory || recalling || !turn.trim()) return;
    const memory = selectedMemory;
    setRecalling(true);
    setScreen("future");
    setRecallText("");
    try {
      const rows = await loadMemories(memory.placeName || memory.placeId);
      if (!rows.some(row => row.id === memory.id)) {
        setRecallText("This reflection is no longer in your journal.");
        return;
      }
      const result = await api.wonder({journeyId: memory.journeyId, placeId: memory.placeId,
        memoryId: memory.id, question: turn.trim()});
      setRecallText(result.answer);
      setTextTurn("");
    } catch {
      setRecallText("Buzz is offline. Your saved reflection is below.");
    } finally { setRecalling(false); }
  }

  const navVisible = !["splash", "save", "future", "pause", "wander"].includes(screen);
  const activeTab =
    screen === "wonder" || screen === "story" ? 1 : screen === "memory" || screen === "detail" ? 2 : 0;

  return (
    <main className="app-surface relative h-dvh w-full overflow-hidden bg-paper text-ink">
      {screen === "splash" ? (
        <section className="cafe-splash">
          <div>
            <p className="font-hand text-[34px] leading-none tracking-[-1.6px] text-purple">Pathways</p>
            <h1 className="mt-10 font-hand text-[32px] leading-tight text-purple">Don’t just get there.<br />Be there.</h1>
            <p className="mt-4 max-w-[18rem] text-[16px] leading-relaxed text-ink-2">
              Take a walk through Chiang Mai with Buzz. Pick a detour, ask about a detail, and keep what you discover.
            </p>
          </div>
          <div className="splash-itinerary" aria-hidden="true"><span>Tha Phae Gate</span><span>A coffee stop?</span><span>Khao Soi Khun Yai</span></div>
          <PrimaryButton disabled={!mounted} onClick={() => setScreen("wander")}>Begin</PrimaryButton>
        </section>
      ) : null}

      {screen === "wander" ? (
        <section className="wander">
          <div className="absolute inset-0">
            {mounted ? (
              <MapCanvas
                fitPadding={WANDER_PAD}
                route={selectedRoute}
                routeColor={mode === "hidden_discoveries" && plan?.hidden ? "#4d2d66" : "#777a83"}
                altRoute={mode === "hidden_discoveries" && plan?.hidden ? plan.baseline : null}
                origin={plan?.origin}
                destination={plan?.destination}
                pois={mode === "hidden_discoveries" && plan?.hidden ? plan.pois : []}
                user={user}
              />
            ) : null}
          </div>
          <div className="wander-top">
            <p className="wander-wordmark">
              Pathways<span>.</span>
            </p>
            <label className="wander-input">
              <button type="button" className="wander-locate" aria-label="Use my location" onClick={locateMe}>
                ↗
              </button>
              <input
                value={originQuery}
                placeholder="current location"
                aria-label="Starting place"
                onChange={(event) => { setOriginQuery(event.target.value); planRequest.current = ""; setPlan(null); setPlanning(false); }}
                onBlur={refreshPlan}
              />
            </label>
            <label className="wander-input">
              <input
                value={destQuery}
                placeholder="where to"
                aria-label="Destination"
                onChange={(event) => { setDestQuery(event.target.value); planRequest.current = ""; setPlan(null); setPlanning(false); }}
                onBlur={refreshPlan}
              />
            </label>
            {gpsDenied ? <p className="wander-note">Location is off. Type a starting place.</p> : null}
            {planError ? <p role="alert" className="wander-note">{planError}</p> : null}
          </div>
          <div className="wander-sheet">
            <p className="wander-caption">
              {mode === "hidden_discoveries" && plan?.hidden ? "the interesting way." : "straight to lunch."}
            </p>
            <p className="wander-lead">
              {mode === "hidden_discoveries" && plan?.hidden
                ? "One discovery stop within your 15-minute detour budget"
                : "The conventional route · no discovery stops"}
            </p>
            <div className="mb-2.5">
              <WanderRoute
                title="Fastest route"
                subtitle={plan ? `Direct to ${plan.destination.name.split(",")[0]}` : "Direct"}
                selected={!(mode === "hidden_discoveries" && plan?.hidden)}
                minutes={plan ? legClock(plan.baseline).minutes : undefined}
                detail={plan ? `min · ${legClock(plan.baseline).km} km` : planning ? "…" : undefined}
                onClick={() => setMode("fast_track")}
              />
              {mode === "hidden_discoveries" && plan?.hidden ? (
                <WanderRoute
                  title="Your pathway"
                  subtitle={plan.hidden.poi.name}
                  selected
                  minutes={`+${plan.hidden.extraMinutes}`}
                  detail={`min · ${legClock(plan.hidden.leg).km} km`}
                />
              ) : null}
            </div>
            {planning ? <p role="status" className="wander-note">Finding walking routes and checking sources…</p> : null}
            {plan?.routing === "recorded-osm-foot" && <p className="wander-note">{plan.evidenceLabel}</p>}
            {(planning || planError) && !plan && originQuery === DEMO_ORIGIN && destQuery === DEMO_DEST &&
              <Chip onClick={async () => {
                const key = planRequest.current;
                try {
                  const response = await fetch("/recorded-cafe-walk.json");
                  if (!response.ok) throw new Error();
                  const recorded = await response.json() as PlanResponse;
                  if (key !== planRequest.current) return;
                  planRequest.current = "recorded";
                  setPlanning(false); setPlanError(null); setPlan(recorded); setMode("fast_track");
                } catch { setPlanError("The recorded walk could not load."); }
              }}>Use recorded café walk</Chip>}
            {planError && !planning && <Chip onClick={() => { planRequest.current = ""; refreshPlan(); }}>Retry live route</Chip>}
            {plan && !plan.hidden ? <p className="wander-note">No stop nearby</p> : null}
            <button
              type="button"
              className="wander-start"
              disabled={!plan || planning || starting}
              onClick={() => {
                if (plan?.hidden && mode === "fast_track") {
                  setMode("hidden_discoveries");
                  return;
                }
                void startWalk();
              }}
            >
              {starting ? "Starting…" : mode === "hidden_discoveries" ? "Start wandering ↗" : plan && !plan.hidden ? "Start direct walk ↗" : "Explore with Buzz ↗"}
            </button>
            {plan?.hidden && mode === "fast_track" && <button type="button" disabled={starting} className="min-h-11 w-full text-sm text-purple" onClick={() => void startWalk()}>Take the direct walk</button>}
          </div>
          <nav className="wander-nav" aria-label="Primary">
            {(
              [
                ["Wander", "wander"],
                ["Wonder", "wonder"],
                ["Remember", "memory"],
              ] as const
            ).map(([label, target], index) => (
              <button
                key={label}
                type="button"
                className={index === 0 ? "on" : undefined}
                onClick={() => {
                  if (target === "memory") {
                    void loadMemories();
                    try {
                      setPhotos(JSON.parse(window.localStorage.getItem("pathways-photos") || "{}") as Record<string, string>);
                    } catch {
                      setPhotos({});
                    }
                  }
                  if (target === "wonder" && !journeyId) { showToast("Start a walk to ask Buzz about a place."); return; }
                  setScreen(target);
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden>
                  {index === 1 ? <circle cx="12" cy="12" r="8" /> : null}
                  <path d={NAV_ICONS[index]} />
                </svg>
                {label}
              </button>
            ))}
          </nav>
        </section>
      ) : null}

      {screen === "walk" ? (
        <section className="flex h-full flex-col">
          <header className="flex shrink-0 items-center gap-2 bg-paper px-3 pt-6 pb-2">
            <button type="button" className="grid h-11 w-11 place-items-center text-[22px] text-purple" onClick={() => { setJourneyId(null); setScreen("wander"); }}>
              ‹
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] tracking-wide text-muted uppercase">
                {mode === "hidden_discoveries" ? "With a stop" : "Direct"}
              </p>
              <h3 className="truncate text-[16px]">To {plan?.destination.name}</h3>
            </div>
            <button
              type="button"
              className="min-h-11 px-2 text-[13px] text-purple"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                const point = user || sampleRoute(selectedRoute, 0) || plan?.origin;
                if (point) void sendEvent(next ? "mute" : "unmute", point, 10);
              }}
            >
              {muted ? "Unmute" : "Mute"}
            </button>
          </header>
          <div className="map-frame">
            {mounted ? (
              <MapCanvas
                route={selectedRoute}
                origin={plan?.origin}
                destination={plan?.destination}
                pois={mode === "hidden_discoveries" ? plan?.pois : []}
                user={user}
              />
            ) : null}
          </div>
          <div className="walk-sheet overflow-y-auto bg-paper px-5 pt-3 pb-[5.25rem] shadow-[0_-10px_28px_#24251c12]">
            <div className="flex items-center gap-3">
              <Orb />
              <div>
                <strong className="text-[15px]">Buzz</strong>
                <p className="text-[13px] text-purple">
                  {caption || voiceLabel || "Walking with you. Look, or talk."}
                </p>
              </div>
            </div>
            {plan?.routing === "recorded-osm-foot" && <p className="wander-note">Recorded café walk · 12 Dec 2026</p>}
            {gpsDenied && !replay && <p className="wander-note">Location is off. Replay the stop to try a nudge.</p>}
            {replay && <p role="status" className="wander-note">Location replay · {currentPlace?.name}</p>}
            {mode === "hidden_discoveries" && currentPlace && <div className="cafe-stop">
              <button type="button" aria-expanded={stopOpen} onClick={() => setStopOpen(!stopOpen)}>
                <span>Your discovery stop</span><strong>{currentPlace.name}</strong><b aria-hidden>{stopOpen ? "−" : "+"}</b>
              </button>
              {stopOpen && <div>{plan?.evidence[0] ? <><p>{plan.evidence[0].excerpt}</p><a href={plan.evidence[0].url} target="_blank" rel="noreferrer">{plan.evidence[0].title} ↗</a></> : <p>No live source</p>}</div>}
            </div>}
            {nudge && !later && !muted ? (
              <div className="mt-4">
                <h2 className="font-hand text-[26px] text-purple">Worth a look</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{nudge.text}</p>
                {nudge.sources.length ? (
                  <ul className="mt-2 space-y-1 text-[13px]">
                    {nudge.sources.map((source) => (
                      <li key={source.id}>
                        <a className="text-purple underline" href={source.url} target="_blank" rel="noreferrer">
                          {source.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <PrimaryButton onClick={() => setScreen("wonder")}>Look closer</PrimaryButton>
                <button type="button" className="mt-1 min-h-11 w-full text-[13px] text-muted" onClick={() => setLater(true)}>
                  Keep walking
                </button>
              </div>
            ) : (
              <div className="mt-3">
                <PrimaryButton onClick={() => setScreen("wonder")}>Look closer</PrimaryButton>
                <button
                  type="button"
                  className="mt-2 min-h-11 w-full rounded-2xl border border-purple text-[15px] text-purple"
                  disabled={conversation.status === "connecting"}
                  onClick={() => conversation.status === "connected" ? void conversation.endSession() : void startVoice()}
                >
                  {conversation.status === "connected" ? "Done talking" : "Talk with Buzz"}
                </button>
                <div className="mt-2 flex justify-between text-[13px] text-muted">
                  <button type="button" className="min-h-11" onClick={() => setScreen("pause")}>
                    A quiet moment
                  </button>
                  <button
                    type="button"
                    className="min-h-11"
                    onClick={() => {
                      setReplay(true);
                      const point = currentPlace;
                      if (point) {
                        setUser(point);
                        void sendEvent("replay", point, 8);
                      }
                    }}
                  >
                    {replay ? "Replay stop again" : "Replay location at stop"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {screen === "wonder" ? (
        <section className="relative min-h-dvh bg-[#c7c4b8]">
          <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Captured detail" className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
          {!photo && <div className="camera-reticle" aria-hidden="true" />}
          <div className="absolute top-[57px] right-[18px] left-[18px] z-10 flex items-center justify-between">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("walk")}>
              ‹
            </button>
            <div className="rounded-glass border border-glass-border bg-glass px-3 py-2 text-[12px]">Photo view</div>
            <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => { void loadMemories(); setScreen("memory"); }}>
              ☆
            </button>
          </div>
          <div className="absolute right-5 bottom-[90px] left-5 z-10">
            <div className="rounded-glass border border-glass-border bg-glass p-4 backdrop-blur-lg">
              <div className="flex items-center gap-3">
                <Orb />
                <div>
                  <strong>Wonder with Buzz</strong>
                  <p className="text-[12px] text-muted">Curious about something?</p>
                </div>
              </div>
              {cameraError ? <p className="mt-2 text-[12px] text-body-2">{cameraError}</p> : null}
              <div className="mt-3 flex flex-col gap-2">
                <Chip onClick={() => void enableCamera()}>Enable camera</Chip>
                <Chip onClick={() => fileRef.current?.click()}>Upload a photo</Chip>
                <label className="text-xs text-purple" htmlFor="photo-question">Your question</label>
                <input id="photo-question" aria-label="Question for Buzz" value={question} maxLength={800} onChange={event => setQuestion(event.target.value)} className="min-h-11 border-b border-line text-sm" />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"

                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void compressImage(file).then(setPhoto).catch((error: unknown) => {
                    setCameraError(error instanceof Error ? error.message : "Could not read the photo.");
                  });
                }}
              />
            </div>
            <div className="mt-4 flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Capture a photo"
                onClick={() => {
                  void captureFrame().then(() => undefined);
                }}
                className="h-[58px] w-[58px] rounded-full border-4 border-white bg-green shadow-[inset_0_0_0_4px_#4d2d66]"
              />
              <PrimaryButton disabled={asking || !question.trim()} onClick={() => void askBuzz()}>
                {asking ? "Asking…" : "Ask Buzz"}
              </PrimaryButton>
            </div>
          </div>
        </section>
      ) : null}

      {screen === "story" ? (
        <section className="relative min-h-dvh">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-[#c7c4b8]" />
          )}
          <button type="button" className="absolute top-[57px] left-[18px] z-10 grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("wonder")}>
            ‹
          </button>
          <div className="absolute right-0 bottom-0 left-0 z-10 max-h-[85dvh] overflow-y-auto rounded-t-[28px] border border-line-sheet bg-paper px-[19px] pt-3 pb-[77px]">
            <div className="mx-auto mb-3 h-1 w-8 rounded bg-line" />
            <div className="flex items-center gap-3">
              <Orb />
              <div>
                <strong>Buzz</strong>
                <p className="text-[12px] text-muted">A little story for you</p>
              </div>
            </div>
            <h1 className="mt-4 font-hand text-[26px] text-purple">a closer look.</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{answer}</p>
            {sources.length ? (
              <ul className="mt-3 space-y-1 text-[13px]">
                {sources.map((source) => (
                  <li key={source.id}>
                    <a className="text-purple underline" href={source.url} target="_blank" rel="noreferrer">
                      {source.title}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
            {answerUncertain && <p className="wander-note">Buzz is uncertain about this detail.</p>}
            {!sources.length && <p className="wander-note">No live source</p>}
            {voiceLabel && <p role="status" className="wander-note">{voiceLabel}</p>}
            {caption ? <p className="mt-3 text-[14px] text-purple">{caption}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {voiceStatus === "connected"
                ? <Chip onClick={() => void conversation.endSession()}>Done talking</Chip>
                : <Chip onClick={() => void startVoice()}>{voiceStatus === "connecting" ? "Connecting…" : "Talk with Buzz"}</Chip>}
              {voiceStatus !== "connected" && <button id="read-buzz-answer" type="button" disabled={reading} onClick={() => void readAloud()} className="min-h-11 rounded-chip border border-line px-3 text-[13px] text-purple">{reading ? "Reading…" : "Read aloud"}</button>}
              <Chip onClick={() => setScreen("walk")}>Back to the map</Chip>
            </div>
            <label className="mt-3 block text-[12px] text-muted">
              Text follow-up
              <input
                value={textTurn}
                onChange={(event) => setTextTurn(event.target.value)}
                className="mt-1 w-full border-b border-ink bg-transparent py-2 text-[14px] outline-none"
              />
            </label>
            <Chip
              onClick={() => {
                if (conversation.status === "connected" && textTurn.trim()) {
                  conversation.sendUserMessage(textTurn.trim());
                  setTextTurn("");
                  return;
                }
                if (textTurn.trim()) {
                  void askBuzz(textTurn, true);
                }
              }}
            >
              {asking ? "Asking…" : "Send text"}
            </Chip>
            <PrimaryButton onClick={() => setScreen("save")}>Remember this moment</PrimaryButton>
          </div>
        </section>
      ) : null}

      {screen === "save" ? (
        <section className="min-h-dvh px-5 pt-[61px] pb-10">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("story")}>
            ‹
          </button>
          <p className="mt-4 text-[12px] font-[550] text-purple">A moment worth keeping</p>
          <h1 className="mt-2 font-hand text-[28px] text-purple">a moment to keep.</h1>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="mt-4 h-[185px] w-full rounded-photo object-cover" />
          ) : (
            <div className="mt-4 h-[185px] rounded-photo bg-[#e8e4d8]" />
          )}
          <h2 className="mt-4 font-hand text-[21px]">{currentPlace?.name}</h2>
          <label className="mt-4 block text-[12px] text-muted" htmlFor="reflection">
            Your reflection
          </label>
          <textarea
            id="reflection"
            rows={3}
            value={reflection}
            onChange={(event) => setReflection(event.target.value)}
            className="mt-2 w-full border-b border-ink bg-transparent py-2 text-[15px] outline-none"
          />
          <div className="mt-4 flex items-center gap-3">
            <Orb />
            <p className="text-[12px] text-purple">I’ll remember this with you after you confirm.</p>
          </div>
          <PrimaryButton disabled={saving || !reflection.trim()} onClick={() => void saveMoment()}>
            {saving ? "Saving…" : "Save to our memories"}
          </PrimaryButton>
        </section>
      ) : null}

      {screen === "pause" ? (
        <section className="min-h-dvh bg-paper px-5 pt-[60px] pb-10">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("walk")}>
            ‹
          </button>
          <p className="mt-4 text-[12px] font-[550] text-purple">wonder · a little pause</p>
          <h1 className="mt-3 font-hand text-[29px] font-medium text-purple">listen for a moment.</h1>
          <div className="mt-4 flex h-72 items-end rounded-[5px] bg-[#253a23] p-4 text-paper">
            <p className="text-[15px] leading-[1.5]">Phone down. No recording. Just the street you are already on.</p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Orb />
            <strong>Buzz</strong>
          </div>
          <p className="mt-3 text-[15px] leading-[1.5] text-purple">
            Nothing to look up. Nothing to rush towards. When you are ready, keep the feeling or continue the walk.
          </p>
          <PrimaryButton
            onClick={() => setScreen("save")}
          >
            Keep this moment
          </PrimaryButton>
          <button
            type="button"
            className="mt-2 min-h-11 w-full rounded-chip border border-line text-[13px] text-purple"
            onClick={() => setScreen("walk")}
          >
            Continue our walk
          </button>
        </section>
      ) : null}

      {screen === "memory" ? (
        <section className="absolute inset-0 z-10 overflow-auto bg-paper px-[20px] pt-[58px] pb-24">
          <p className="text-[12px] font-[550] text-purple">the places we’ve been</p>
          <h1 className="mt-1 font-hand text-[28px] text-purple">our little adventures.</h1>
          <p className="wander-note">{journalLabel} · Keyword retrieval</p>
          {memories.length === 0 ? (
            <p className="mt-4 text-[14px] leading-relaxed text-muted">Places you keep with Buzz will gather here.</p>
          ) : (
            <div className="journal-grid mt-4">
              {memories.map((memory) => (
                <button
                  key={memory.id}
                  type="button"
                  className="journal-card min-h-11 bg-transparent p-0 text-left text-[12px] text-purple"
                  onClick={() => {
                    setSelectedMemory(memory);
                    setScreen("detail");
                  }}
                >
                  {photos[memory.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photos[memory.id]} alt="" className="mb-1 h-24 w-full rounded-[3px] object-cover" />
                  ) : (
                    <span className="mb-1 grid h-24 w-full place-items-center rounded-[3px] bg-green text-[28px] text-purple">✧</span>
                  )}
                  <span className="block">{memory.placeName || memory.placeId}</span>
                  <span className="mt-1 block text-[11px] text-muted">{memory.reflection}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {screen === "detail" && selectedMemory ? (
        <section className="min-h-dvh overflow-auto px-5 pt-[61px] pb-24">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("memory")}>
            ‹
          </button>
          <h1 className="mt-4 font-hand text-[28px] text-purple">the things we almost missed.</h1>
          <h2 className="mt-4 font-hand text-[21px]">{selectedMemory.placeName || selectedMemory.placeId}</h2>
          <p className="mt-3 font-hand text-[18px] text-purple">“{selectedMemory.reflection}”</p>
          <p className="mt-2 text-[13px] text-body-2">{selectedMemory.observedFact}</p>
          <div className="mt-5 flex items-center gap-3">
            <Orb />
            <div>
              <strong>Buzz remembers</strong>
              <p className="text-[12px] text-muted">Kept with you</p>
            </div>
          </div>
          <PrimaryButton onClick={() => setScreen(journeyId ? "walk" : "wander")}>Return to Wander</PrimaryButton>
          <Chip onClick={() => void recall()}>Ask Buzz about this later</Chip>
        </section>
      ) : null}

      {screen === "future" ? (
        <div className="absolute right-0 bottom-0 left-0 z-10 max-h-[85dvh] overflow-y-auto rounded-t-[28px] border border-line-sheet bg-paper px-[19px] pt-3 pb-8">
          <div className="flex items-center gap-3">
            <Orb />
            <div>
              <strong>Buzz remembers</strong>
              <p className="text-[12px] text-muted">From a walk you shared</p>
            </div>
          </div>
          <h1 className="mt-4 font-hand text-[26px] text-purple">Remember this street?</h1>
          <p className="mt-3 text-[15px] leading-[1.45] text-purple">
            {recalling ? "Looking up your saved reflection…" : recallText}
          </p>
          <blockquote className="my-4 border-l-2 border-green pl-3 text-sm">{selectedMemory?.reflection}</blockquote>
          <p className="wander-note">{journalLabel} · Keyword retrieval</p>
          <label className="mt-3 block text-sm">Ask about this memory
            <input value={textTurn} onChange={event => setTextTurn(event.target.value)} className="mt-1 block min-h-11 w-full border-b border-line" />
          </label>
          <PrimaryButton disabled={recalling || !textTurn.trim()} onClick={() => void recall(textTurn)}>Ask Buzz</PrimaryButton>
          <Chip onClick={() => setScreen("detail")}>Revisit our memory</Chip>
        </div>
      ) : null}

      {navVisible ? (
        <nav className="absolute right-4 bottom-[19px] left-4 z-20 flex justify-around rounded-nav border border-glass-border bg-glass px-1 py-1 backdrop-blur-[18px]">
          {["Wander", "Wonder", "Remember"].map((label, index) => (
            <button
              key={label}
              type="button"
              className={`min-h-11 w-[31%] text-[11px] ${activeTab === index ? "font-bold text-purple" : "text-[#807a70]"}`}
              onClick={() => {
                if (index === 2) {
                  void loadMemories();
                  try {
                    setPhotos(JSON.parse(window.localStorage.getItem("pathways-photos") || "{}") as Record<string, string>);
                  } catch {
                    setPhotos({});
                  }
                }
                if (index === 1 && !journeyId) { showToast("Start a walk to use Wonder."); setScreen("wander"); return; }
                setScreen(index === 0 ? (journeyId ? "walk" : "wander") : index === 1 ? "wonder" : "memory");
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      ) : null}

      {toast ? (
        <div className="absolute right-8 bottom-24 left-8 z-30 rounded-glass border border-glass-border bg-glass px-3 py-3 text-center text-[13px]">
          {toast}
        </div>
      ) : null}
    </main>
  );
}

export default function PathwaysApp() {
  return (
    <ConversationProvider>
      <AppShell />
    </ConversationProvider>
  );
}
