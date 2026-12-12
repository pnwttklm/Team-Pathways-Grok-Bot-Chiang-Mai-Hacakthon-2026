"use client";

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
import WonderScreen from "@/components/WonderScreen";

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
    () => () => undefined,
    () => window.location.hash === "#closing",
    () => false,
  );
}

function AppShell() {
  const scene = new URLSearchParams(useQuerySearch()).get("scene") ?? "";
  const [appliedScene, setAppliedScene] = useState("");
  const [screen, setScreen] = useState<Screen>("splash");
  const [placeId, setPlaceId] = useState<number | null>(null);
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
  const [question, setQuestion] = useState("What is this, and why is it here?");
  const [answer, setAnswer] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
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
    if (id === 2) {
      setPlaceId(null);
      setScreen("wonder");
      return;
    }
    setPlaceId(id);
  }

  async function startWalk() {
    setReplay(false);
    setReplayIndex(0);
    setNudge(null);
    setLater(false);
    setWalkCard("quiet");
    setPlaceId(null);
    if (plan && selectedRoute) {
      try {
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
      } catch (error) {
        const raw = error instanceof Error ? error.message : "Could not start the walk.";
        setPlanError(raw.toLowerCase().includes("fallback") ? raw : `Route fallback: ${raw}`);
      }
    } else {
      setPlanError((current) => current || "Route fallback: the live route did not come back. Showing the illustrated pathway.");
    }
    setScreen("walk");
  }

  async function askBuzz(prompt?: string, options?: { requirePhoto?: boolean }) {
    const asked = (prompt ?? question).trim();
    if (!asked) return;
    if (prompt) setQuestion(prompt);
    if (options?.requirePhoto && !photo) {
      setAskError("Take or upload a photo first.");
      return;
    }
    if (!journeyId) {
      const message = "Buzz fallback: start a walk first so Buzz can answer about this photo.";
      setSources([]);
      if (screen === "wonder") {
        setAskError(message);
        return;
      }
      setAnswer(message);
      return;
    }
    setAsking(true);
    setAskError(null);
    try {
      const result = await api.wonder({
        journeyId,
        question: asked,
        placeId: plan?.pois[0]?.id,
        imageBase64: photo || undefined,
      });
      const text = result.answer?.trim() || "";
      if (!text) {
        setAskError("Buzz fallback: no answer came back. Nothing was invented.");
        return;
      }
      const labelled = /cannot ground|will not invent/i.test(text)
        ? `Buzz fallback: ${text}`
        : result.uncertain && result.sources.length === 0
          ? `No live source. ${text}`
          : text;
      setAnswer(labelled);
      setSources(result.sources);
      setScreen("story");
    } catch (error) {
      const raw = error instanceof Error ? error.message : "Could not ask Buzz.";
      const labelled = /fallback/i.test(raw) ? raw : `Buzz fallback: ${raw}`;
      setSources([]);
      if (screen === "wonder") {
        setAskError(labelled);
        return;
      }
      setAnswer(labelled);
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

  const placeStop = placeId === null || (screen !== "wander" && screen !== "walk") ? null : v6Stop(placeId);
  const closingLink = useClosingLink();
  const showClosing = screen === "closing" || (closingLink && screen === "splash");
  const navVisible = !["splash", "save", "future", "pause", "wander", "walk", "wonder", "closing"].includes(
    screen,
  );
  const activeTab =
    screen === "wonder" || screen === "story" ? 1 : screen === "memory" || screen === "detail" ? 2 : 0;

  return (
    <main className="relative mx-auto h-dvh w-full max-w-[430px] overflow-hidden bg-paper text-ink shadow-[0_10px_44px_#24251c25]">
      {screen === "splash" && !showClosing ? (
        <section className="v6-splash" aria-label="Pathways">
          <button type="button" className="v6-splash-go" aria-label="Start wandering" onClick={() => setScreen("wander")} />
        </section>
      ) : null}

      {screen === "wander" ? (
        <section className="wander" aria-busy={planning}>
          <div className="absolute inset-0">
            <V6Map discovery={mode === "hidden_discoveries"} onPlace={openPlace} onBird={() => setScreen("pause")} />
          </div>
          <div className="wander-top">
            <p className="wander-wordmark">
              Pathways<span>.</span>
            </p>
            <label className="wander-input v6-origin">
              <span aria-hidden>↗</span>
              <input
                value={originQuery}
                aria-label="Starting place"
                onChange={(event) => setOriginQuery(event.target.value)}
                onBlur={refreshPlan}
              />
            </label>
            <label className="wander-input">
              <input
                value={destQuery}
                aria-label="Destination"
                onChange={(event) => setDestQuery(event.target.value)}
                onBlur={refreshPlan}
              />
            </label>
            {gpsDenied ? <p className="wander-note">Location is off. Type a starting place.</p> : null}
          </div>
          <div className="wander-sheet">
            {planError ? <p className="wander-note">{planError}</p> : null}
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
                minutes="Fastest"
                onClick={() => setMode("fast_track")}
              />
              {mode === "hidden_discoveries" ? (
                <WanderRoute
                  title="Your pathway"
                  subtitle="Coffee, design & local heritage"
                  selected
                  minutes="Serendipity"
                />
              ) : null}
            </div>
            <button
              type="button"
              className="wander-start"
              onClick={() => {
                if (mode === "fast_track") {
                  setMode("hidden_discoveries");
                  return;
                }
                void startWalk();
              }}
            >
              {mode === "hidden_discoveries" ? "Start wandering ↗" : "Explore with Buzz ↗"}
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
            <V6Map discovery={mode === "hidden_discoveries"} onPlace={openPlace} onBird={() => setScreen("pause")} />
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
                  : mode === "hidden_discoveries"
                    ? "Follow the purple pathway · demo"
                    : "Follow the fastest path · demo"}
              </span>
            </div>
          </header>
          <div className="walk-sheet">
            <div className="walk-handle" />
            <div className="v6-buzzline">
              <button type="button" className="walk-buzz" aria-label="Talk with Buzz" onClick={() => void startVoice()}>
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
                <p className="v6-eyebrow">Design Week · 5–13 Dec 2026</p>
                <h2>Hey Woody, we’re in luck!</h2>
                <p>
                  Design Week is happening at the City Arts &amp; Cultural Centre. I know you love art and design, and
                  tomorrow is the last day. Shall we check it out?
                </p>
                {nudge ? (
                  <div>
                    <p className="walk-note">Live nudge: {nudge.text}</p>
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
        <WonderScreen
          photo={photo}
          asking={asking}
          askError={askError}
          onPhoto={(dataUrl) => {
            setPhoto(dataUrl);
            setAskError(null);
          }}
          onBack={() => setScreen("walk")}
          onMemories={() => {
            void loadMemories();
            try {
              setPhotos(JSON.parse(window.localStorage.getItem("pathways-photos") || "{}") as Record<string, string>);
            } catch {
              setPhotos({});
            }
            setScreen("memory");
          }}
          onWander={() => setScreen("wander")}
          onAsk={() => void askBuzz("What is this, and why is it here?", { requirePhoto: true })}
        />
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

      {placeStop ? (
        <V6Place
          key={placeStop.id}
          stop={placeStop}
          onClose={() => setPlaceId(null)}
          onPrimary={() => {
            const action = placeStop.action;
            setPlaceId(null);
            if (action === "wonder") setScreen("wonder");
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

export default function PathwaysApp() {
  return (
    <ConversationProvider>
      <AppShell />
    </ConversationProvider>
  );
}
