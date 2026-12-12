"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ConversationProvider,
  useConversation,
} from "@elevenlabs/react";
import { BirdScreen } from "@/components/BirdScreen";
import { ClosingScreen } from "@/components/ClosingScreen";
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
  | "pause"
  | "closing";

const DEMO_ORIGIN = "Tha Phae Gate";
const DEMO_DEST = "Khao Soi Khun Yai";
const WANDER_PAD = { top: 280, bottom: 400, left: 32, right: 32 };
const WALK_PAD = { top: 170, bottom: 430, left: 36, right: 36 };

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

function placeTitle(name?: string | null) {
  const trimmed = name?.split(",")[0]?.trim();
  return trimmed || "your destination";
}

function WalkOrb() {
  return (
    <span className="walk-orb" aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d="M12 1.4c.35 3.7 1.55 5.35 5.1 6.6C13.55 9.25 12.35 10.9 12 14.6c-.35-3.7-1.55-5.35-5.1-6.6C10.45 6.75 11.65 5.1 12 1.4z" />
        <path d="M18.2 13.2c.18 1.5.7 2.15 2.1 2.6-1.4.45-1.92 1.1-2.1 2.6-.18-1.5-.7-2.15-2.1-2.6 1.4-.45 1.92-1.1 2.1-2.6z" />
      </svg>
    </span>
  );
}

function LaneMark() {
  return (
    <svg className="walk-thumb-art" viewBox="0 0 76 64" aria-hidden>
      <rect width="76" height="64" fill="var(--color-line)" />
      <circle cx="16" cy="22" r="12" fill="var(--color-green)" stroke="var(--color-purple)" strokeWidth="1.4" />
      <circle cx="60" cy="20" r="14" fill="var(--color-green)" stroke="var(--color-purple)" strokeWidth="1.4" />
      <path d="M38 64c8-16 8-28 0-40" fill="none" stroke="var(--color-purple)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="38" cy="18" r="5" fill="var(--color-paper)" stroke="var(--color-purple)" strokeWidth="1.4" />
    </svg>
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
        reject(new Error("Could not read the photo."));
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.72);
      URL.revokeObjectURL(url);
      resolve(data);
    };
    image.onerror = () => reject(new Error("Could not read the photo."));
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

function useClosingLink() {
  return useSyncExternalStore(
    () => () => undefined,
    () => window.location.hash === "#closing",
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
  const [replayIndex, setReplayIndex] = useState(0);
  const [user, setUser] = useState<LatLng | null>(null);
  const [nudge, setNudge] = useState<{ text: string; sources: Evidence[] } | null>(null);
  const [later, setLater] = useState(false);
  const [walkCard, setWalkCard] = useState<"quiet" | "look">("quiet");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [question, setQuestion] = useState("What is this, and why is it here?");
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<Evidence[]>([]);
  const [asking, setAsking] = useState(false);
  const [reflection, setReflection] = useState("");
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<MemoryRecord | null>(null);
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
    onError: () => setVoiceLabel("Continuing in text"),
  });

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
    } catch {
      const local = window.localStorage.getItem("pathways-memories");
      if (local) setMemories(JSON.parse(local) as MemoryRecord[]);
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
          setWalkCard("look");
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
    setPlanning(true);
    setPlanError(null);
    try {
      const result = await api.plan({
        originQuery: query === "Current location" ? undefined : query,
        destinationQuery: destQuery,
        origin: point || undefined,
        extraMinutes: 15,
      });
      setPlan(result);
      setMode("fast_track");
    } catch (error) {
      setPlan(null);
      setPlanError(error instanceof Error ? error.message : "We couldn't find a walking path. Try another place.");
    } finally {
      setPlanning(false);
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
    const created = await api.createJourney({
      selectedRoute,
      mode,
      origin: { lat: plan.origin.lat, lng: plan.origin.lng },
      destination: { lat: plan.destination.lat, lng: plan.destination.lng },
      originName: plan.origin.name,
      destinationName: plan.destination.name,
      baseline: plan.baseline,
      pois: plan.pois,
      evidence: plan.evidence,
    });
    setJourneyId(created.journeyId);
    setReplay(false);
    setReplayIndex(0);
    setNudge(null);
    setLater(false);
    setWalkCard("quiet");
    setScreen("walk");
  }

  async function enableCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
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
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setPhoto(canvas.toDataURL("image/jpeg", 0.72));
  }

  async function askBuzz() {
    if (!journeyId) return;
    setAsking(true);
    try {
      const result = await api.wonder({
        journeyId,
        question,
        placeId: plan?.pois[0]?.id,
        imageBase64: photo || undefined,
      });
      setAnswer(result.answer);
      setSources(result.sources);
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
    setVoiceLabel(null);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const session = await api.voiceSession();
      if (session.conversationToken) {
        await conversation.startSession({
          conversationToken: session.conversationToken,
          connectionType: "webrtc",
        });
        setVoiceLabel("Talking with Buzz");
        return;
      }
      if (session.signedUrl) {
        await conversation.startSession({
          signedUrl: session.signedUrl,
          connectionType: "websocket",
        });
        setVoiceLabel("Talking with Buzz");
        return;
      }
      throw new Error("no session");
    } catch {
      setVoiceLabel("Continuing in text");
      if (answer) {
        try {
          const response = await fetch("/api/voice/speak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: answer.slice(0, 400) }),
          });
          if (response.ok) {
            const blob = await response.blob();
            const audio = new Audio(URL.createObjectURL(blob));
            await audio.play();
            setCaption(answer);
            return;
          }
        } catch {
          // Text remains available.
        }
      }
    }
  }

  async function saveMoment() {
    if (!journeyId || !reflection.trim()) return;
    const record = await api.saveMemory({
      journeyId,
      placeId: plan?.pois[0]?.id || plan?.destination.id || "unknown",
      placeName: plan?.pois[0]?.name || plan?.destination.name,
      observedFact: answer || "A detail noticed on the walk.",
      reflection: reflection.trim(),
      evidenceIds: sources.map((source) => source.id),
      location: plan?.pois[0]
        ? { lat: plan.pois[0].lat, lng: plan.pois[0].lng }
        : plan
          ? { lat: plan.destination.lat, lng: plan.destination.lng }
          : undefined,
    });
    const next = [...memories, record];
    setMemories(next);
    window.localStorage.setItem("pathways-memories", JSON.stringify(next));
    if (photo) {
      const stored = { ...photos, [record.id]: photo };
      setPhotos(stored);
      window.localStorage.setItem("pathways-photos", JSON.stringify(stored));
    }
    showToast("Saved to our memories");
    setScreen("memory");
  }

  async function recall() {
    await loadMemories(selectedMemory?.placeName || destQuery);
    setScreen("future");
  }

  function leaveBird(remember: boolean) {
    if (remember) {
      try {
        window.localStorage.setItem("pathways-pause", "1");
      } catch {
        showToast("Could not keep this moment on this device.");
        return;
      }
      showToast("A quiet moment, remembered");
    }
    // Same exit as the prototype showDesign(): the walk returns with the look card,
    // whose next control opens Wonder. Nothing is written to the journal.
    setLater(false);
    setWalkCard("look");
    setScreen("walk");
  }

  const closingLink = useClosingLink();
  const showClosing = screen === "closing" || (closingLink && screen === "splash");
  const navVisible = !["splash", "save", "future", "pause", "wander", "walk", "closing"].includes(
    screen,
  );
  const activeTab =
    screen === "wonder" || screen === "story" ? 1 : screen === "memory" || screen === "detail" ? 2 : 0;

  return (
    <main className="relative mx-auto h-dvh w-full max-w-[430px] overflow-hidden bg-paper text-ink shadow-[0_10px_44px_#24251c25]">
      {screen === "splash" && !showClosing ? (
        <section className="flex h-full flex-col justify-between px-6 pt-16 pb-12">
          <div>
            <p className="font-hand text-[34px] leading-none tracking-[-1.6px] text-purple">Pathways</p>
            <h1 className="mt-10 font-hand text-[32px] leading-tight text-purple">Walk the long way.</h1>
            <p className="mt-4 max-w-[18rem] text-[16px] leading-relaxed text-ink-2">
              A companion for the streets between where you are and where you are going.
            </p>
          </div>
          <PrimaryButton onClick={() => setScreen("wander")}>Begin</PrimaryButton>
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
                onChange={(event) => setOriginQuery(event.target.value)}
                onBlur={refreshPlan}
              />
            </label>
            <label className="wander-input">
              <input
                value={destQuery}
                placeholder="where to"
                onChange={(event) => setDestQuery(event.target.value)}
                onBlur={refreshPlan}
              />
            </label>
            {gpsDenied ? <p className="wander-note">Location is off. Type a starting place.</p> : null}
            {planError ? <p className="wander-note">{planError}</p> : null}
          </div>
          <div className="wander-sheet">
            <p className="wander-caption">
              {mode === "hidden_discoveries" && plan?.hidden ? "the interesting way." : "straight to lunch."}
            </p>
            <p className="wander-lead">
              {mode === "hidden_discoveries" && plan?.hidden
                ? "Curated by Buzz · a morning of little discoveries"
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
            {plan && !plan.hidden ? <p className="wander-note">No stop nearby</p> : null}
            <button
              type="button"
              className="wander-start"
              disabled={!plan || planning || !plan.hidden}
              onClick={() => {
                if (!plan?.hidden) return;
                if (mode === "fast_track") {
                  setMode("hidden_discoveries");
                  return;
                }
                void startWalk();
              }}
            >
              {mode === "hidden_discoveries" && plan?.hidden ? "Start wandering ↗" : "Explore with Buzz ↗"}
            </button>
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
        <section className="walk">
          <div className="absolute inset-0">
            {mounted ? (
              <MapCanvas
                fitPadding={WALK_PAD}
                route={selectedRoute}
                routeColor={mode === "hidden_discoveries" ? "#4d2d66" : "#777a83"}
                origin={plan?.origin}
                destination={plan?.destination}
                pois={mode === "hidden_discoveries" ? plan?.pois : []}
                user={user}
              />
            ) : null}
            {!selectedRoute?.geometry || selectedRoute.geometry.length < 2 ? (
              <p className="walk-fallback">Route unavailable. The line appears when a real path comes back.</p>
            ) : null}
          </div>
          <header className="walk-top">
            <button type="button" className="walk-back" aria-label="Back to Wander" onClick={() => setScreen("wander")}>
              ‹
            </button>
            <div className="walk-heading">
              <p className="walk-eyebrow">{mode === "hidden_discoveries" ? "Hidden Discoveries" : "Fastest route"}</p>
              <h3>Towards {placeTitle(plan?.destination.name)}</h3>
              <span className="walk-guidance">
                {replay
                  ? "Location replay"
                  : !selectedRoute?.geometry || selectedRoute.geometry.length < 2
                    ? "Route unavailable"
                    : mode === "hidden_discoveries"
                      ? "Follow the purple pathway"
                      : "Follow the direct path"}
              </span>
            </div>
            <button
              type="button"
              className="walk-mute"
              aria-pressed={muted}
              aria-label={muted ? "Unmute Buzz" : "Mute Buzz"}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                const point = user || sampleRoute(selectedRoute, replayIndex) || plan?.origin;
                if (point) void sendEvent(next ? "mute" : "unmute", point, 10);
              }}
            >
              {muted ? "Unmute" : "Mute"}
            </button>
          </header>
          <div className="walk-sheet">
            <div className="walk-handle" />
            <button type="button" className="walk-buzz" aria-label="Talk with Buzz" onClick={() => void startVoice()}>
              <WalkOrb />
              <span>
                <strong>Buzz is with you</strong>
                <p>{caption || voiceLabel || "Enjoy the walk. I'll keep an eye out."}</p>
              </span>
            </button>
            {voiceLabel === "Continuing in text" ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const line = textTurn.trim();
                  if (!line) return;
                  setQuestion(line);
                  setCaption(line);
                  setTextTurn("");
                  setScreen("wonder");
                }}
              >
                <p className="walk-note">Voice fallback: continuing in text.</p>
                <input
                  className="walk-text"
                  value={textTurn}
                  onChange={(event) => setTextTurn(event.target.value)}
                  placeholder="Type to Buzz"
                  aria-label="Type to Buzz"
                />
              </form>
            ) : null}
            {walkCard === "look" ? (
              <div className="walk-nudge">
                <h2>
                  {nudge && !later ? placeTitle(plan?.pois[0]?.name || plan?.destination.name) : "Look closer"}
                </h2>
                <p>
                  {nudge && !later ? nudge.text : "Point the camera at what you notice, or talk with Buzz."}
                </p>
                {nudge && !later && nudge.sources.length ? (
                  <ul className="walk-sources">
                    {nudge.sources.map((source) => (
                      <li key={source.id}>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : nudge && !later ? (
                  <p className="walk-note">{plan?.evidenceLabel || "No live source"}</p>
                ) : null}
                <button type="button" className="walk-chip" onClick={() => setScreen("wonder")}>
                  Look closer
                </button>
                <button
                  type="button"
                  className="walk-textbtn"
                  onClick={() => {
                    setLater(true);
                    setWalkCard("quiet");
                  }}
                >
                  Maybe later
                </button>
                <button
                  type="button"
                  className="walk-textbtn"
                  onClick={() => {
                    const next = replay ? replayIndex + 4 : replayIndex;
                    setReplay(true);
                    setReplayIndex(next);
                    const point = sampleRoute(selectedRoute, next);
                    if (point) {
                      setUser(point);
                      void sendEvent("replay", point, 8);
                    }
                  }}
                >
                  {replay ? "Location replay · next step" : "Location replay"}
                </button>
              </div>
            ) : (
              <div className="walk-nudge">
                <h2>Hey, slow down a little.</h2>
                <p>Hear those birds? Let’s put the destination aside for a moment.</p>
                <button type="button" className="walk-thumb" onClick={() => setScreen("pause")}>
                  <LaneMark />
                  <span>
                    take a little pause ↗<small>Listen to the city around us</small>
                  </span>
                </button>
                <button type="button" className="walk-chip" onClick={() => setWalkCard("look")}>
                  Keep wandering
                </button>
              </div>
            )}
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
                  setScreen(target === "wander" ? "wander" : target);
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

      {screen === "wonder" ? (
        <section className="relative min-h-dvh bg-[#c7c4b8]">
          <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Captured detail" className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
          <div className="absolute top-[57px] right-[18px] left-[18px] z-10 flex items-center justify-between">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("walk")}>
              ‹
            </button>
            <div className="rounded-glass border border-glass-border bg-glass px-3 py-2 text-[12px]">Photo view</div>
            <button type="button" className="grid h-11 w-11 place-items-center rounded-glass border border-glass-border bg-glass" onClick={() => setScreen("memory")}>
              ☆
            </button>
          </div>
          <div className="absolute right-5 bottom-[90px] left-5 z-10">
            <div className="rounded-glass border border-glass-border bg-glass p-4">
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
                <Chip onClick={() => setQuestion("What is this, and why is it here?")}>
                  What is this, and why is it here?
                </Chip>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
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
                aria-label="Capture and ask Buzz"
                onClick={() => {
                  void captureFrame().then(() => undefined);
                }}
                className="h-[58px] w-[58px] rounded-full border-4 border-white bg-green shadow-[inset_0_0_0_4px_#4d2d66]"
              />
              <PrimaryButton disabled={asking} onClick={() => void askBuzz()}>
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
          <div className="absolute right-0 bottom-0 left-0 z-10 rounded-t-[28px] border border-line-sheet bg-paper px-[19px] pt-3 pb-[77px]">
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
            {caption ? <p className="mt-3 text-[14px] text-purple">{caption}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Chip onClick={() => void startVoice()}>Talk with Buzz</Chip>
              <Chip onClick={() => conversation.endSession()}>Done talking</Chip>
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
                  setQuestion(textTurn.trim());
                  void askBuzz();
                }
              }}
            >
              Send text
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
          <h2 className="mt-4 font-hand text-[21px]">{plan?.pois[0]?.name || plan?.destination.name}</h2>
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
          <PrimaryButton disabled={!reflection.trim()} onClick={() => void saveMoment()}>
            Save to our memories
          </PrimaryButton>
        </section>
      ) : null}

      {screen === "pause" ? (
        <BirdScreen
          onBack={() => leaveBird(false)}
          onContinue={() => leaveBird(false)}
          onKeep={() => leaveBird(true)}
        />
      ) : null}

      {screen === "memory" ? (
        <section className="absolute inset-0 z-10 overflow-auto bg-paper px-[20px] pt-[58px] pb-24">
          <p className="text-[12px] font-[550] text-purple">the places we’ve been</p>
          <h1 className="mt-1 font-hand text-[28px] text-purple">our little adventures.</h1>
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
          <PrimaryButton onClick={() => setScreen("walk")}>Walk this pathway again</PrimaryButton>
          <Chip onClick={() => void recall()}>Ask Buzz about this later</Chip>
        </section>
      ) : null}

      {screen === "future" ? (
        <div className="absolute right-0 bottom-0 left-0 z-10 rounded-t-[28px] border border-line-sheet bg-paper px-[19px] pt-3 pb-8">
          <div className="flex items-center gap-3">
            <Orb />
            <div>
              <strong>Buzz remembers</strong>
              <p className="text-[12px] text-muted">From a walk you shared</p>
            </div>
          </div>
          <h1 className="mt-4 font-hand text-[26px] text-purple">Remember this street?</h1>
          <p className="mt-3 text-[15px] leading-[1.45] text-purple">
            {memories[0]
              ? `You saved ${memories[0].placeName || "a stop"} and wrote: “${memories[0].reflection}”`
              : "Walk somewhere together, then ask Buzz about it."}
          </p>
          <PrimaryButton onClick={() => setScreen(memories[0] ? "detail" : "memory")}>Revisit our memory</PrimaryButton>
          <button
            type="button"
            className="mt-2 min-h-11 w-full rounded-chip border border-line bg-transparent text-[13px] text-purple"
            onClick={() => setScreen("closing")}
          >
            End this wander
          </button>
        </div>
      ) : null}

      {showClosing ? (
        <ClosingScreen
          onNewWander={() => {
            if (window.location.hash === "#closing") {
              window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
            }
            setScreen("wander");
          }}
        />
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
