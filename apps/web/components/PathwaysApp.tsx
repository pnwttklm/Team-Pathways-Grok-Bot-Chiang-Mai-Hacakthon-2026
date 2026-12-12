"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ConversationProvider,
  useConversation,
} from "@elevenlabs/react";
import { BirdScreen } from "@/components/BirdScreen";
import { ClosingScreen } from "@/components/ClosingScreen";
import V6Map from "@/components/V6Map";
import V6Place from "@/components/V6Place";
import { v6Photo, v6Stop } from "@/components/v6Stops";
import {
  api,
  type Evidence,
  type LatLng,
  type MemoryRecord,
  type PlanResponse,
  type RouteLeg,
} from "@/lib/api";
import {
  DetailScreen,
  FutureScreen,
  MemoryScreen,
  readStoredPhotos,
} from "@/components/RememberScreens";
import SaveScreen from "@/components/SaveScreen";
import StoryScreen from "@/components/StoryScreen";
import WonderScreen from "@/components/WonderScreen";
import { imageToJpegDataUrl } from "@/lib/photo";
import {
  DEMO_PILL,
  TEMPLE_FEELING,
  TEMPLE_META,
  TEMPLE_MORE,
  TEMPLE_NAME,
  TEMPLE_PHOTO,
  TEMPLE_POINT,
  TEMPLE_STORY,
  isTemplePhoto,
} from "@/lib/temple";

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

const StreetMap = dynamic(() => import("./MapCanvas"), { ssr: false });
const DEMO_ORIGIN = "Tha Phae Gate";
const DEMO_DEST = "Khao Soi Khun Yai";

const NAV_ICONS = [
  "M3 18Q9 6 15 12T21 3M3 18l5 1M21 3l-1 5",
  "M12 2v4M12 18v4M2 12h4M18 12h4",
  "M12 20S3 15 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 7-9 12-9 12Z",
];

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

function useQuerySearch() {
  return useSyncExternalStore(
    () => () => undefined,
    () => window.location.search,
    () => "",
  );
}

function sampleRoute(route: RouteLeg | null, index: number): LatLng | null {
  if (!route?.geometry?.length) return null;
  const clamped = Math.max(0, Math.min(index, route.geometry.length - 1));
  return route.geometry[clamped];
}

function useClosingLink() {
  return useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("hashchange", onStoreChange);
      return () => window.removeEventListener("hashchange", onStoreChange);
    },
    () => window.location.hash === "#closing" || window.location.hash === "#b",
    () => false,
  );
}

function useLaunchScreen(): Screen {
  return useSyncExternalStore(
    () => () => undefined,
    () => {
      const hash = window.location.hash.replace("#", "");
      if (hash === "wonder" || hash === "story" || hash === "save") return hash;
      return "splash";
    },
    () => "splash",
  );
}

function AppShell({ htmlDemo }: { htmlDemo: boolean }) {
  const scene = new URLSearchParams(useQuerySearch()).get("scene") ?? "";
  const [appliedScene, setAppliedScene] = useState("");
  const launchScreen = useLaunchScreen();
  const [screenOverride, setScreen] = useState<Screen | null>(null);
  const screen = screenOverride ?? launchScreen;
  const [placeId, setPlaceId] = useState<number | null>(null);
  const [originQuery, setOriginQuery] = useState(DEMO_ORIGIN);
  const [destQuery, setDestQuery] = useState(DEMO_DEST);
  const [gpsDenied, setGpsDenied] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [streetMap, setStreetMap] = useState(false);
  const [starting, setStarting] = useState(false);
  const [mode, setMode] = useState<"fast_track" | "hidden_discoveries">("fast_track");
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [replay, setReplay] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [user, setUser] = useState<LatLng | null>(null);
  const [nudge, setNudge] = useState<{ text: string; sources: Evidence[] } | null>(null);
  const [later, setLater] = useState(false);
  const [walkCard, setWalkCard] = useState<"quiet" | "look">("quiet");
  const [photo, setPhoto] = useState<string | null>(TEMPLE_PHOTO);
  const [question, setQuestion] = useState("What is this, and why is it here?");
  const [answer, setAnswer] = useState<string | null>(null);
  const [answerFallback, setAnswerFallback] = useState(false);
  const [more, setMore] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [sources, setSources] = useState<Evidence[]>([]);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reflection, setReflection] = useState(htmlDemo ? "" : TEMPLE_FEELING);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<MemoryRecord | null>(null);
  const [journalLabel, setJournalLabel] = useState<string | null>(null);
  const [retrievalLabel, setRetrievalLabel] = useState<string | null>(null);
  const [recallMemory, setRecallMemory] = useState<MemoryRecord | null>(null);
  const [sampleJournal, setSampleJournal] = useState(false);
  const [voiceLabel, setVoiceLabel] = useState<string | null>(null);
  const [buzzMuted, setBuzzMuted] = useState(false);
  const buzzMutedRef = useRef(false);
  const spokenAnswer = useRef<HTMLAudioElement | null>(null);
  const [caption, setCaption] = useState("");
  const [textTurn, setTextTurn] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const planRequest = useRef("");
  const wonderJourneyId = useRef<string | null>(null);

  const conversation = useConversation({
    volume: htmlDemo ? (buzzMuted ? 0 : 1) : undefined,
    onMessage: (payload) => {
      if (payload.message) setCaption(payload.message);
    },
    onError: () => setVoiceLabel("Continuing in text"),
  });
  const { status: voiceStatus, endSession } = conversation;
  useEffect(() => {
    if (htmlDemo && screen !== "walk" && screen !== "story" && voiceStatus === "connected") {
      void endSession();
    }
  }, [htmlDemo, screen, voiceStatus, endSession]);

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
    let local: MemoryRecord[] = [];
    try {
      const raw = window.localStorage.getItem("pathways-memories");
      const parsed = raw ? (JSON.parse(raw) as MemoryRecord[]) : [];
      if (Array.isArray(parsed)) local = parsed;
    } catch {
      local = [];
    }
    try {
      const result = await api.memories(query);
      const ids = new Set(result.memories.map((memory) => memory.id));
      const merged = [...result.memories, ...local.filter((memory) => !ids.has(memory.id))];
      setMemories(merged);
      setJournalLabel(result.journalLabel);
      if (query) setRetrievalLabel(result.retrievalLabel);
      return merged;
    } catch {
      setJournalLabel("Memory fallback · saved on this device");
      if (query) setRetrievalLabel("Memory fallback · saved on this device");
      setMemories(local);
      return local;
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
    if (htmlDemo || screen !== "walk" || replay) return;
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
  }, [htmlDemo, screen, replay, sendEvent]);

  async function findPathways(overrides?: { originQuery?: string; origin?: LatLng }) {
    const query = overrides?.originQuery ?? originQuery;
    const point = overrides?.origin ?? (query === "Current location" ? user : undefined);
    setPlanning(true);
    setPlanError(null);
    try {
      const recorded = htmlDemo && query === DEMO_ORIGIN && destQuery === DEMO_DEST;
      let result: PlanResponse;
      if (recorded) {
        const response = await fetch("/recorded-cafe-walk.json");
        if (!response.ok) throw new Error("The recorded street route could not load.");
        result = await response.json();
      } else {
        result = await api.plan({
          originQuery: query === "Current location" ? undefined : query,
          destinationQuery: destQuery,
          origin: point || undefined,
          extraMinutes: 15,
        });
      }
      setPlan(result);
    } catch (error) {
      setPlan(null);
      const raw = error instanceof Error ? error.message : "The live route did not come back.";
      const offline = /failed|fetch|network|500|refused/i.test(raw);
      setPlanError(
        offline
          ? "Route fallback: the live route did not come back. Showing the illustrated pathway."
          : raw.toLowerCase().includes("fallback")
            ? raw
            : `Route fallback: ${raw}`,
      );
    } finally {
      setPlanning(false);
    }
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

  const stops: Record<string, number> = { cafe: 0, design: 1, gate: 3, khao: 4, sign: 6 };
  if (htmlDemo) stops.temple = 2;
  if (scene && scene !== appliedScene) {
    setAppliedScene(scene);
    if (scene === "splash") setScreen("splash");
    if (scene === "fastest") setScreen("wander");
    if (scene === "pathway" || scene === "walk" || scene in stops) {
      setMode("hidden_discoveries");
      setScreen(scene === "walk" ? "walk" : "wander");
    }
    if (scene in stops) setPlaceId(stops[scene]);
    if (scene === "bird") setScreen("pause");
  }

  function openPlace(id: number) {
    if (id === 2 && !htmlDemo) {
      setPlaceId(null);
      setScreen("wonder");
      return;
    }
    setPlaceId(id);
  }

  async function startWalk() {
    if (starting) return;
    setStarting(true);
    setReplay(false);
    setJourneyId(null);
    setReplayIndex(0);
    setNudge(null);
    setLater(false);
    setWalkCard("quiet");
    setPlaceId(null);
    if (plan && selectedRoute && (!htmlDemo || mode === "fast_track" || plan.hidden)) {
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
        }, htmlDemo ? AbortSignal.timeout(5000) : undefined);
        setJourneyId(created.journeyId);
      } catch (error) {
        const raw = error instanceof Error ? error.message : "Could not start the walk.";
        setPlanError(raw.toLowerCase().includes("fallback") ? raw : `Route fallback: ${raw}`);
      }
    } else {
      setStreetMap(false);
      setPlanError((current) => current || "Route fallback: the live route did not come back. Showing the illustrated pathway.");
    }
    setStarting(false);
    setScreen("walk");
  }

  async function ensureWonderJourney(signal?: AbortSignal): Promise<string> {
    if (journeyId && (!htmlDemo || !isTemplePhoto(photo))) return journeyId;
    if (wonderJourneyId.current) return wonderJourneyId.current;
    const leg = { distanceMeters: 0, durationSeconds: 0, geometry: [TEMPLE_POINT] };
    const created = await api.createJourney({
      selectedRoute: leg,
      mode: "fast_track",
      origin: TEMPLE_POINT,
      destination: TEMPLE_POINT,
      originName: TEMPLE_NAME,
      destinationName: TEMPLE_NAME,
      pois: [{ id: "wat-phra-singh", name: TEMPLE_NAME, lat: TEMPLE_POINT.lat, lng: TEMPLE_POINT.lng }],
      evidence: [],
    }, signal);
    wonderJourneyId.current = created.journeyId;
    return created.journeyId;
  }

  function showStoryFallback() {
    setAnswer(TEMPLE_STORY.join("\n\n"));
    setAnswerFallback(true);
    setSources([]);
    setScreen("story");
  }

  async function askBuzz(prompt?: string, options?: { requirePhoto?: boolean; more?: boolean }) {
    const asked = (prompt ?? question).trim();
    if (!asked || asking) return;
    if (prompt) setQuestion(prompt);
    if (options?.requirePhoto && !photo) {
      setAskError("Take or upload a photo first.");
      return;
    }
    setAsking(true);
    setAskError(null);
    if (!options?.more) setMore(null);
    try {
      const signal = AbortSignal.timeout(htmlDemo ? 15000 : 20000);
      const [id, imageBase64] = await Promise.all([
        ensureWonderJourney(signal),
        photo ? imageToJpegDataUrl(photo) : undefined,
      ]);
      const result = await api.wonder({
        journeyId: id,
        question: asked,
        placeId: isTemplePhoto(photo) ? "wat-phra-singh" : plan?.pois[0]?.id,
        imageBase64,
        priorAnswer: options?.more ? answer?.slice(0, 3000) : undefined,
      }, signal);
      const text = result.answer?.trim() || "";
      if (!text || /cannot ground|will not invent|Buzz is unavailable/i.test(text)) {
        throw new Error("ungrounded");
      }
      if (options?.more) {
        setMore(text);
        setSources(result.sources);
      } else {
        setAnswer(text);
        setAnswerFallback(false);
        setSources(result.sources);
        setScreen("story");
      }
    } catch {
      if (options?.more) {
        setMore(`Buzz fallback: ${isTemplePhoto(photo) ? TEMPLE_MORE : "I couldn't add to that just now."}`);
      } else if (isTemplePhoto(photo)) {
        showStoryFallback();
      } else {
        setAnswer(null);
        setAnswerFallback(true);
        setSources([]);
        setAskError("Buzz fallback: I couldn't answer about this photo.");
      }
    } finally {
      setAsking(false);
    }
  }

  async function startVoice() {
    if (voiceStatus === "connected") {
      await endSession();
      setVoiceLabel(null);
      return;
    }
    if (voiceStatus === "connecting" || voiceLabel === "Connecting…") return;
    if (buzzMutedRef.current) return;
    setVoiceLabel("Connecting…");
    try {
      const session = await api.voiceSession();
      if (buzzMutedRef.current) {
        setVoiceLabel(null);
        return;
      }
      const onConnect = () => {
        if (buzzMutedRef.current) conversation.setVolume({ volume: 0 });
        conversation.sendContextualUpdate(JSON.stringify({
          place: isTemplePhoto(photo) ? TEMPLE_NAME : plan?.hidden?.poi.name,
          previousAnswer: answer,
        }));
        setVoiceLabel("Talking with Buzz");
      };
      if (session.conversationToken) {
        conversation.startSession({
          conversationToken: session.conversationToken,
          connectionType: "webrtc",
          onConnect,
        });
        return;
      }
      if (session.signedUrl) {
        conversation.startSession({
          signedUrl: session.signedUrl,
          connectionType: "websocket",
          onConnect,
        });
        return;
      }
      throw new Error("no session");
    } catch {
      setVoiceLabel("Continuing in text");
      if (answer && !buzzMutedRef.current) {
        try {
          const response = await fetch("/api/voice/speak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: answer.slice(0, 400) }),
          });
          if (response.ok) {
            const blob = await response.blob();
            if (buzzMutedRef.current) return;
            stopSpokenAnswer();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            spokenAnswer.current = audio;
            const release = () => {
              URL.revokeObjectURL(url);
              if (spokenAnswer.current === audio) spokenAnswer.current = null;
            };
            audio.addEventListener("ended", release, { once: true });
            try {
              await audio.play();
              setCaption(answer);
            } catch {
              release();
            }
          }
        } catch {
          // Text remains available.
        }
      }
    }
  }

  function stopSpokenAnswer() {
    const audio = spokenAnswer.current;
    if (!audio) return;
    audio.pause();
    URL.revokeObjectURL(audio.src);
    spokenAnswer.current = null;
  }

  function toggleBuzzMute() {
    const next = !buzzMutedRef.current;
    buzzMutedRef.current = next;
    setBuzzMuted(next);
    if (next) stopSpokenAnswer();
  }

  async function saveMoment() {
    const feeling = reflection.trim();
    if (!feeling || saving) return;
    setSaving(true);
    const placeName = isTemplePhoto(photo) ? TEMPLE_NAME : plan?.pois[0]?.name || plan?.destination.name || TEMPLE_NAME;
    const location = isTemplePhoto(photo)
      ? TEMPLE_POINT
      : plan?.pois[0]
        ? { lat: plan.pois[0].lat, lng: plan.pois[0].lng }
        : plan
          ? { lat: plan.destination.lat, lng: plan.destination.lng }
          : TEMPLE_POINT;
    const fact = (answerFallback ? TEMPLE_STORY.join(" ") : answer?.trim()) || TEMPLE_STORY.join(" ");
    let record: MemoryRecord;
    try {
      const id = await ensureWonderJourney();
      record = await api.saveMemory({
        journeyId: id,
        placeId: isTemplePhoto(photo) ? "wat-phra-singh" : plan?.pois[0]?.id || "wat-phra-singh",
        placeName,
        observedFact: fact,
        reflection: feeling,
        evidenceIds: sources.map((source) => source.id),
        location,
      });
    } catch {
      record = {
        id: `local-${crypto.randomUUID()}`,
        ownerId: "local",
        journeyId: wonderJourneyId.current || journeyId || "demo",
        placeId: isTemplePhoto(photo) ? "wat-phra-singh" : plan?.pois[0]?.id || "wat-phra-singh",
        placeName,
        observedFact: fact,
        reflection: feeling,
        retrieval: "keyword",
        location,
        savedAt: new Date().toISOString(),
      };
    }
    const next = [...memories.filter((item) => item.id !== record.id), record];
    const stored = photo ? { ...readStoredPhotos(), [record.id]: photo } : readStoredPhotos();
    if (photo) setPhotos(stored);
    let storedOk = true;
    try {
      window.localStorage.setItem("pathways-memories", JSON.stringify(next));
      window.localStorage.setItem("pathways-photos", JSON.stringify(stored));
    } catch {
      storedOk = false;
    }
    setSampleJournal(false);
    if (record.id.startsWith("local-")) {
      setMemories(next);
      setJournalLabel("Memory fallback · saved on this device");
    } else {
      await loadMemories();
      setPhotos(readStoredPhotos());
    }
    showToast(storedOk ? "Saved to our memories" : "Saved for this visit. This browser blocked keeping it.");
    setSaving(false);
    setScreen("memory");
  }

  function openMemory(sample = false) {
    setSampleJournal(sample);
    void loadMemories();
    setPhotos(readStoredPhotos());
    setScreen("memory");
  }

  async function openFuture() {
    const query = selectedMemory?.reflection || selectedMemory?.placeName || "this street";
    const rows = await loadMemories(query);
    const preferred = rows.find((row) => row.id === selectedMemory?.id) || rows[0] || selectedMemory;
    setRecallMemory(preferred || null);
    setScreen("future");
  }

  function replayStop() {
    const stop = plan?.hidden?.poi;
    if (!stop || !journeyId) return;
    setReplay(true);
    setUser(stop);
    void sendEvent("replay", stop, 8);
  }

  async function walkThisPathwayAgain() {
    if (!plan?.hidden) {
      setScreen(journeyId ? "walk" : "wander");
      return;
    }
    setMode("hidden_discoveries");
    try {
      const created = await api.createJourney({
        selectedRoute: plan.hidden.leg,
        mode: "hidden_discoveries",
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
    } catch {
      setScreen(journeyId ? "walk" : "wander");
    }
  }

  useEffect(() => {
    function openFromHash() {
      const hash = window.location.hash.replace(/^#/, "").toLowerCase();
      if (hash === "9" || hash === "scene9") {
        openMemory(true);
      } else if (hash === "memory") {
        openMemory(false);
      } else if (hash === "detail") {
        setScreen("detail");
      } else if (hash === "future" || hash === "a") {
        void openFuture();
      } else if (hash === "wonder" || hash === "story" || hash === "save") {
        setScreen(hash);
      } else if (hash === "closing" || hash === "b") {
        setScreen("closing");
      }
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
    // Hash jumps are the prototype scene keys. openMemory and openFuture close over the latest save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const placeStop = placeId !== null && (screen === "wander" || screen === "walk" || (htmlDemo && screen === "memory"))
    ? v6Stop(placeId)
    : null;
  const closingLink = useClosingLink();
  const showClosing = screen === "closing" || closingLink;
  const navVisible = ![
    "splash",
    "save",
    "future",
    "pause",
    "wander",
    "walk",
    "wonder",
    "story",
    "memory",
    "detail",
    "closing",
  ].includes(
    screen,
  ) && !showClosing;
  const activeTab =
    screen === "wonder" || screen === "story" ? 1 : screen === "memory" || screen === "detail" ? 2 : 0;
  const showingStreetMap = htmlDemo && streetMap && Boolean(plan && (mode === "fast_track" || plan.hidden));
  const routeMap = showingStreetMap && plan ? (
    <div className="demo-street-map">
      <StreetMap route={selectedRoute}
        altRoute={mode === "hidden_discoveries" ? plan.baseline : null}
        routeColor={mode === "fast_track" ? "#777a83" : undefined}
        origin={plan.origin} destination={plan.destination}
        pois={mode === "hidden_discoveries" ? plan.pois : []} user={user} />
    </div>
  ) : <V6Map discovery={mode === "hidden_discoveries"} onPlace={openPlace} onBird={() => setScreen("pause")} />;
  const mapToggle = htmlDemo && plan && (mode === "fast_track" || plan.hidden) ? (
    <button type="button" className="demo-map-toggle" aria-pressed={showingStreetMap} onClick={() => setStreetMap(!streetMap)}>
      {showingStreetMap ? "Illustrated map" : "Street map"}
    </button>
  ) : null;

  return (
    <main className={`relative mx-auto h-dvh w-full max-w-[430px] overflow-hidden bg-paper text-ink ${htmlDemo ? "html-demo" : "shadow-[0_10px_44px_#24251c25]"}`}>
      {screen === "splash" && !showClosing ? (
        <section className={htmlDemo ? "cafe-splash" : "v6-splash"} aria-label="Pathways">
          <div className={htmlDemo ? "v6-splash" : undefined}>
          <button type="button" className="v6-splash-go" aria-label="Start wandering" onClick={() => setScreen("wander")} />
          </div>
        </section>
      ) : null}

      {screen === "wander" ? (
        <section className="wander" aria-busy={planning}>
          <div className="absolute inset-0">
            {routeMap}
          </div>
          <div className="wander-top">
            <p className="wander-wordmark">
              Pathways<span>.</span>
            </p>
            {mapToggle}
            <label className="wander-input v6-origin">
              <span aria-hidden>↗</span>
              <input
                value={originQuery}
                aria-label="Starting place"
                onChange={(event) => { setOriginQuery(event.target.value); if (htmlDemo) setPlan(null); }}
                onBlur={refreshPlan}
              />
            </label>
            <label className="wander-input">
              <input
                value={destQuery}
                aria-label="Destination"
                onChange={(event) => { setDestQuery(event.target.value); if (htmlDemo) setPlan(null); }}
                onBlur={refreshPlan}
              />
            </label>
            {gpsDenied ? <p className="wander-note">Location is off. Type a starting place.</p> : null}
          </div>
          <div className="wander-sheet">
            {planError ? <p className="wander-note">{planError}</p> : null}
            {htmlDemo && showingStreetMap && plan ? (
              <p className="wander-note">{plan.routing === "recorded-osm-foot" ? "Recorded walking route · 12 Dec" : "Live walking route"}
                {mode === "hidden_discoveries" && plan.hidden ? ` · via ${plan.hidden.poi.name}` : ""}
              </p>
            ) : null}
            <p className="wander-caption">
              {mode === "hidden_discoveries" ? "the interesting way." : "straight to lunch."}
            </p>
            <p className="wander-lead">
              {mode === "hidden_discoveries"
                ? "Curated by Buzz · a morning of little discoveries"
                : "The conventional route · no discovery stops"}
            </p>
            <div className="mb-2.5" id="routes">
              <WanderRoute
                title="Fastest route"
                subtitle={mode === "hidden_discoveries" ? "Fastest to lunch" : `Fastest to ${destQuery}`}
                selected={mode !== "hidden_discoveries"}
                minutes={htmlDemo && showingStreetMap && plan ? `${Math.round(plan.baseline.durationSeconds / 60)} min` : "Fastest"}
                onClick={() => setMode("fast_track")}
              />
              {mode === "hidden_discoveries" ? (
                <WanderRoute
                  title="Your pathway"
                  subtitle="Coffee, design & local heritage"
                  selected
                  minutes={htmlDemo && showingStreetMap && plan?.hidden ? `+${plan.hidden.extraMinutes} min` : "Serendipity"}
                />
              ) : null}
            </div>
            <button
              type="button"
              className="wander-start"
              disabled={starting}
              onClick={() => {
                if (mode === "fast_track") {
                  setMode("hidden_discoveries");
                  return;
                }
                void startWalk();
              }}
            >
              {starting ? "Starting…" : mode === "hidden_discoveries" ? "Start wandering ↗" : "Explore with Buzz ↗"}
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
                    openMemory(false);
                    return;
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
            {routeMap}
          </div>
          <header className="walk-top">
            <button type="button" className="walk-back" aria-label="Back to Wander" onClick={() => setScreen("wander")}>
              ‹
            </button>
            <div className="walk-heading">
              <p className="walk-eyebrow">{mode === "hidden_discoveries" ? "Hidden Discoveries" : "Fastest route"}</p>
              <h3>Towards {destQuery}</h3>
              <span className="walk-guidance">
                {replay
                  ? "Location replay"
                  : showingStreetMap
                    ? plan?.routing === "recorded-osm-foot" ? "Recorded walking route" : "Live walking route"
                  : mode === "hidden_discoveries"
                    ? "Follow the purple pathway · demo"
                    : "Follow the fastest path · demo"}
              </span>
            </div>
            {mapToggle}
          </header>
          <div className="walk-sheet">
            <div className="walk-handle" />
            <div className="v6-buzzline">
              <button type="button" className="walk-buzz" aria-label={voiceStatus === "connected" ? "End voice chat" : "Talk with Buzz"} onClick={() => void startVoice()}>
                <WalkOrb />
                <span>
                  <strong>Buzz is with you</strong>
                  <p>{caption || voiceLabel || "Enjoy the walk. I'll keep an eye out."}</p>
                </span>
              </button>
              <button
                type="button"
                className="v6-mute"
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
            </div>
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
            {planError ? <p className="walk-note">{planError}</p> : null}
            {walkCard === "look" && !later ? (
              <div className="walk-nudge" id="nudge">
                <p className="v6-eyebrow">{htmlDemo ? "Demo stop · Design Week" : "Design Week · 5–13 Dec 2026"}</p>
                <h2>Hey Woody, we’re in luck!</h2>
                <p>
                  Design Week is happening at the City Arts &amp; Cultural Centre. I know you love art and design, and
                  tomorrow is the last day. Shall we check it out?
                </p>
                {nudge ? (
                  <div>
                    <p className="walk-note">{replay ? "Replayed nudge" : "Live nudge"}: {nudge.text}</p>
                    {nudge.sources.length ? (
                      <ul className="walk-sources">
                        {nudge.sources.map((source) => (
                          <li key={source.id}>
                            <a href={source.url} target="_blank" rel="noreferrer">
                              {source.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="walk-note">{plan?.evidenceLabel || "No live source"}</p>
                    )}
                  </div>
                ) : null}
                <button type="button" className="wander-start" onClick={() => openPlace(1)}>
                  Explore Design Week ↗
                </button>
                <button type="button" className="walk-textbtn" onClick={() => setLater(true)}>
                  Maybe later
                </button>
                {htmlDemo && journeyId && plan?.hidden && !muted && !nudge ? (
                  <button type="button" className="walk-textbtn" onClick={replayStop}>Replay café stop</button>
                ) : null}
                {!htmlDemo && <button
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
                </button>}
              </div>
            ) : walkCard === "look" && later ? (
              <button type="button" className="walk-chip" onClick={() => setScreen("wonder")}>
                Explore with Buzz
              </button>
            ) : (
              <div className="walk-nudge" id="quietnudge">
                <h2>Hey Woody, slow down a little.</h2>
                <p>Hear those birds? Let’s put the destination aside for a moment.</p>
                <button type="button" className="walk-thumb" onClick={() => setScreen("pause")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="walk-thumb-art" src={v6Photo(12)} alt="Leafy Chiang Mai lane" />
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
                    openMemory(false);
                    return;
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
        <WonderScreen
          photo={photo}
          asking={asking}
          askError={askError}
          pill={isTemplePhoto(photo) ? DEMO_PILL : "◉  Photo view"}
          placeLabel={isTemplePhoto(photo) ? TEMPLE_NAME : null}
          buzzMute={htmlDemo ? { muted: buzzMuted, onToggle: toggleBuzzMute } : undefined}
          onPhoto={(dataUrl) => {
            setPhoto(dataUrl);
            setAnswer(null);
            setAnswerFallback(false);
            setMore(null);
            setAskError(null);
          }}
          onBack={() => setScreen("walk")}
          onMemories={() => openMemory(false)}
          onWander={() => setScreen("wander")}
          onAsk={() => void askBuzz("What is this, and why is it here?", { requirePhoto: true })}
        />
      ) : null}

      {screen === "story" ? (
        <StoryScreen
          photo={photo}
          paragraphs={
            answerFallback && isTemplePhoto(photo)
              ? TEMPLE_STORY
              : (answer || "")
                  .split(/\n\n+/)
                  .map((part) => part.trim())
                  .filter(Boolean)
          }
          fallback={answerFallback}
          more={more}
          asking={asking}
          sources={answerFallback ? [] : sources}
          onBack={() => setScreen("wonder")}
          onMore={() =>
            void askBuzz(
              isTemplePhoto(photo)
                ? "Tell me more about Wat Phra Singh and the Phra Singh Buddha image."
                : "Tell me more about what is in this photo, and why it is here.",
              { more: true },
            )
          }
          onMap={() => setScreen("walk")}
          onRemember={() => setScreen("save")}
          onWander={() => setScreen("wander")}
          onMemory={() => openMemory(false)}
          voiceControl={htmlDemo ? {
            label: voiceStatus === "connected" ? "End voice chat" : "Talk with Buzz",
            status: caption || voiceLabel,
            disabled: voiceStatus !== "connected" && buzzMuted,
            onClick: () => void startVoice(),
          } : undefined}
          buzzMute={htmlDemo ? { muted: buzzMuted, onToggle: toggleBuzzMute } : undefined}
        />
      ) : null}

      {screen === "save" ? (
        <SaveScreen
          photo={photo}
          placeName={isTemplePhoto(photo) ? TEMPLE_NAME : plan?.pois[0]?.name || plan?.destination.name || TEMPLE_NAME}
          meta={TEMPLE_META}
          reflection={reflection}
          saving={saving}
          onReflection={setReflection}
          onBack={() => setScreen("story")}
          onSave={() => void saveMoment()}
        />
      ) : null}

      {screen === "pause" ? (
        <BirdScreen
          onBack={() => leaveBird(false)}
          onContinue={() => leaveBird(false)}
          onKeep={() => leaveBird(true)}
        />
      ) : null}

      {screen === "memory" ? (
        <MemoryScreen
          memories={memories}
          photos={photos}
          sampleJournal={sampleJournal}
          journalLabel={journalLabel}
          onFind={() => setScreen("wander")}
          onOpenDetail={(memory) => {
            setSelectedMemory(memory);
            setScreen("detail");
          }}
          onFuture={() => void openFuture()}
          onTripStop={htmlDemo ? openPlace : undefined}
          onNavigate={(target) => {
            if (target === "memory") openMemory(false);
            else setScreen(target);
          }}
        />
      ) : null}

      {screen === "detail" ? (
        <DetailScreen
          memory={selectedMemory}
          photo={selectedMemory ? photos[selectedMemory.id] : undefined}
          sample={!selectedMemory}
          onBack={() => openMemory(sampleJournal && memories.length === 0)}
          onWalkAgain={() => void walkThisPathwayAgain()}
          onPreview={() => void openFuture()}
          onNavigate={(target) => {
            if (target === "memory") openMemory(false);
            else setScreen(target);
          }}
        />
      ) : null}

      {screen === "future" ? (
        <FutureScreen
          memory={recallMemory}
          sample={!recallMemory}
          retrievalLabel={retrievalLabel}
          onRevisit={() => {
            if (recallMemory) setSelectedMemory(recallMemory);
            setScreen("detail");
          }}
          onKeep={() => setScreen(journeyId ? "walk" : "wander")}
          onEnd={() => setScreen("closing")}
        />
      ) : null}

      {showClosing ? (
        <ClosingScreen
          onNewWander={() => {
            if (window.location.hash === "#closing" || window.location.hash === "#b") {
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
                  openMemory(false);
                  return;
                }
                setScreen(index === 0 ? (journeyId ? "walk" : "wander") : "wonder");
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      ) : null}

      {placeStop ? (
        <V6Place
          key={placeStop.id}
          stop={placeStop}
          onClose={() => setPlaceId(null)}
          onPrimary={() => {
            if (htmlDemo && placeStop.id === 1) {
              openPlace(2);
              return;
            }
            const action = placeStop.action;
            setPlaceId(null);
            if (action === "wonder") {
              if (htmlDemo && placeStop.id === 2) {
                setPhoto(TEMPLE_PHOTO);
                setAnswer(null);
                setAnswerFallback(false);
                setMore(null);
                setAskError(null);
              }
              setScreen("wonder");
            }
            if (action === "bird") setScreen("pause");
          }}
        />
      ) : null}

      {toast ? (
        <div className="absolute right-8 bottom-24 left-8 z-30 rounded-glass border border-glass-border bg-glass px-3 py-3 text-center text-[13px]">
          {toast}
        </div>
      ) : null}
    </main>
  );
}

export default function PathwaysApp({ htmlDemo = false }: { htmlDemo?: boolean }) {
  return (
    <ConversationProvider>
      <AppShell htmlDemo={htmlDemo} />
    </ConversationProvider>
  );
}
