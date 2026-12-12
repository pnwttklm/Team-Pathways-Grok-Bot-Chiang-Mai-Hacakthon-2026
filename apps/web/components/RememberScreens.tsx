"use client";

import type { MemoryRecord } from "@/lib/api";

const SAMPLE_TILES = [
  { src: "/v6/img02.jpeg", label: "where we began", stop: 3 },
  { src: "/v6/img03.jpeg", label: "coffee first", stop: 0 },
  { src: "/v6/img14.jpeg", label: "a moment to breathe", stop: 5 },
  { src: "/v6/img08.jpeg", label: "a little inspiration", stop: 1 },
  { src: "/v6/img11.jpeg", label: "golden light", stop: 2 },
  { src: "/v6/img12.jpeg", label: "a delicious ending", stop: 4 },
  { src: "/v6/img13.jpeg", label: "things we noticed", stop: 6 },
] as const;

const SAMPLE_FUTURE =
  "Last year we stopped at Wat Phra Singh. You said it was a little piece of history you almost walked past. Want to revisit it together?";

const NAV = [
  { label: "Wander", target: "wander" as const, icon: "M3 18Q9 6 15 12T21 3M3 18l5 1M21 3l-1 5" },
  { label: "Wonder", target: "wonder" as const, icon: "M12 2v4m0 12v4M2 12h4m12 0h4", circle: true },
  { label: "Remember", target: "memory" as const, icon: "M12 20S3 15 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 7-9 12-9 12Z" },
];

export function readStoredPhotos(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem("pathways-photos") || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

export function formatMemoryDate(iso?: string) {
  if (!iso) return "12 December 2026";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "12 December 2026";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function placeTitle(memory: MemoryRecord) {
  return memory.placeName?.split(",")[0]?.trim() || "a saved moment";
}

function RememberNav({
  active,
  onNavigate,
}: {
  active: "wander" | "wonder" | "memory";
  onNavigate: (target: "wander" | "wonder" | "memory") => void;
}) {
  return (
    <nav className="wander-nav" aria-label="Primary">
      {NAV.map((item) => (
        <button
          key={item.label}
          type="button"
          className={item.target === active ? "on" : undefined}
          onClick={() => onNavigate(item.target)}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            {item.circle ? <circle cx="12" cy="12" r="8" /> : null}
            <path d={item.icon} />
          </svg>
          {item.label}
        </button>
      ))}
    </nav>
  );
}

export function MemoryScreen({
  memories,
  photos,
  sampleJournal,
  journalLabel,
  onFind,
  onOpenDetail,
  onFuture,
  onTripStop,
  onNavigate,
}: {
  memories: MemoryRecord[];
  photos: Record<string, string>;
  sampleJournal: boolean;
  journalLabel: string | null;
  onFind: () => void;
  onOpenDetail: (memory: MemoryRecord | null) => void;
  onFuture: () => void;
  onTripStop?: (stop: number) => void;
  onNavigate: (target: "wander" | "wonder" | "memory") => void;
}) {
  const filled = memories.length > 0;
  const showSample = sampleJournal && !filled;
  const latest = memories[memories.length - 1];
  const fallback =
    journalLabel && journalLabel !== "Convex journal" ? journalLabel : null;

  return (
    <section className="v6-memory">
      <div className="v6-memory-head">
        <p className="v6-eyebrow">the places we’ve been</p>
        <h1>our little adventures.</h1>
        <p className="v6-muted">Chiang Mai · Your shared journey</p>
      </div>
      <div className="v6-memory-sheet">
        <p className="v6-eyebrow">Our memories</p>
        {filled ? (
          <>
            <h2>A morning well spent.</h2>
            <p className="v6-muted">
              {formatMemoryDate(latest?.savedAt)} · With Buzz
            </p>
            {fallback ? <p className="v6-note">{fallback}</p> : null}
            <div className="v6-journal">
              {memories.map((memory) => (
                <button key={memory.id} type="button" onClick={() => onOpenDetail(memory)}>
                  {photos[memory.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photos[memory.id]} alt="" />
                  ) : (
                    <span className="v6-photo-fallback" aria-hidden>
                      ✧
                    </span>
                  )}
                  {placeTitle(memory)}
                </button>
              ))}
            </div>
            <button type="button" className="v6-primary" onClick={() => onOpenDetail(latest ?? null)}>
              Read our reflection ↗
            </button>
            <button type="button" className="v6-chip" onClick={onFuture}>
              One year later · 2027
            </button>
          </>
        ) : showSample ? (
          <>
            <h2>A morning well spent.</h2>
            <p className="v6-note">Sample journal · not a saved memory</p>
            <div className="v6-journal">
              {SAMPLE_TILES.map((tile) => (
                <button key={tile.label} type="button" onClick={() => onOpenDetail(null)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={tile.src} alt={tile.label} />
                  {tile.label}
                </button>
              ))}
            </div>
            <button type="button" className="v6-primary" onClick={() => onOpenDetail(null)}>
              Read our reflection ↗
            </button>
            <button type="button" className="v6-chip" onClick={onFuture}>
              One year later · 2027
            </button>
          </>
        ) : (
          <>
            <h2>Every journey starts somewhere.</h2>
            {fallback ? <p className="v6-note">{fallback}</p> : null}
            <p className="v6-muted">Explore and save a discovery to begin your shared memory map.</p>
            <button type="button" className="v6-primary" onClick={onFind}>
              Find a pathway
            </button>
          </>
        )}
        {onTripStop && !showSample ? (
          <>
            <h2>Photos from the Chiang Mai trip</h2>
            <div className="v6-journal">
              {SAMPLE_TILES.map(({ src, label, stop }) => (
                <button key={stop} type="button" onClick={() => onTripStop(stop)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" />
                  {label}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
      <RememberNav active="memory" onNavigate={onNavigate} />
    </section>
  );
}

export function DetailScreen({
  memory,
  photo,
  sample,
  onBack,
  onWalkAgain,
  onPreview,
  onNavigate,
}: {
  memory: MemoryRecord | null;
  photo?: string;
  sample: boolean;
  onBack: () => void;
  onWalkAgain: () => void;
  onPreview: () => void;
  onNavigate: (target: "wander" | "wonder" | "memory") => void;
}) {
  const name = memory ? placeTitle(memory) : "Wat Phra Singh";
  const quote = memory?.reflection || "";
  const buzz = memory?.observedFact || "We stopped here because you were curious about the golden chedi.";
  const when = memory
    ? `${formatMemoryDate(memory.savedAt)} · ${placeTitle(memory)}`
    : "12 December 2026 · Chiang Mai";
  const picture = photo || (sample || !memory ? "/v6/img11.jpeg" : "");

  return (
    <section className="v6-detail">
      <div className="v6-detail-scroll">
        <button type="button" className="v6-back" aria-label="Back to memories" onClick={onBack}>
          ‹
        </button>
        <p className="v6-eyebrow v6-detail-eyebrow">{when}</p>
        {sample && !memory ? <p className="v6-note">Sample journey · not a saved memory</p> : null}
        <h1>the things we almost missed.</h1>
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="v6-detail-photo" src={picture} alt={memory ? "" : "Wat Phra Singh, Chiang Mai"} />
        ) : (
          <div className="v6-detail-photo v6-photo-fallback" aria-hidden>
            ✧
          </div>
        )}
        <h2>{name}</h2>
        {quote ? <p className="v6-quote">“{quote}”</p> : <p className="v6-quote">“”</p>}
        <div className="v6-buzz">
          <span className="v6-orb" aria-hidden>
            ✧
          </span>
          <div>
            <strong>Buzz remembers</strong>
            <p>{buzz}</p>
          </div>
        </div>
        <button type="button" className="v6-primary" onClick={onWalkAgain}>
          Walk this pathway again ↗
        </button>
        <button type="button" className="v6-chip" onClick={onPreview}>
          Preview our return in 2027
        </button>
      </div>
      <RememberNav active="memory" onNavigate={onNavigate} />
    </section>
  );
}

const FUTURE_MAP = `<svg class="map" viewBox="0 0 375 812" xmlns="http://www.w3.org/2000/svg"><rect width="375" height="812" fill="#faf8ed"/><g transform="translate(0 150)"><path d="M45 60 L45 365 L325 365 L325 60 Z" fill="#edead9" stroke="#b9d5c9" stroke-width="12"/><g stroke="#fffdf4" stroke-width="8" fill="none"><path d="M45 105H325 M45 155H325 M45 205H325 M45 255H325 M45 305H325 M100 60V365 M155 60V365 M215 60V365 M270 60V365"/></g><g font-size="10" fill="#77766b"><text x="136" y="42">OLD CITY</text><text x="114" y="198">Ratchadamnoen Rd.</text><text x="7" y="394">Illustrative route · not live navigation</text></g><path class="comparison" d="M325 205 Q325 157 325 105 Q325 62 270 60 L150 60 Q125 60 125 45" fill="none" stroke="#a8a49d" stroke-width="2.6" stroke-dasharray="4 6"/><path class="path direct" d="M325 205 Q325 157 325 105 Q325 62 270 60 L150 60 Q125 60 125 45" fill="none" stroke="#777a83" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><g fill="#4d2d66"><circle cx="325" cy="205" r="9"/><circle cx="125" cy="45" r="9"/></g><g fill="#4d2d66" font-size="12" font-style="italic"><text x="265" y="228">tha phae gate</text><text x="136" y="35">khao soi khun yai</text></g></g></svg>`;

export function FutureScreen({
  memory,
  sample,
  retrievalLabel,
  onRevisit,
  onKeep,
  onEnd,
}: {
  memory: MemoryRecord | null;
  sample: boolean;
  retrievalLabel: string | null;
  onRevisit: () => void;
  onKeep: () => void;
  onEnd: () => void;
}) {
  const copy = memory
    ? `Last year we stopped at ${placeTitle(memory)}. You wrote: “${memory.reflection}” Want to revisit it together?`
    : SAMPLE_FUTURE;

  return (
    <section className="v6-future">
      <div className="v6-mapmount" dangerouslySetInnerHTML={{ __html: FUTURE_MAP }} />
      <div className="v6-top">
        <p className="v6-eyebrow">One year later · 2027</p>
        <h2>Back in Chiang Mai.</h2>
      </div>
      <div className="v6-sheet">
        <div className="v6-handle" />
        <div className="v6-buzz">
          <span className="v6-orb" aria-hidden>
            ✧
          </span>
          <div>
            <strong>Buzz remembers</strong>
            <p>A shared memory · nearby</p>
          </div>
        </div>
        {sample && !memory ? <p className="v6-note">Sample journey · not a saved memory</p> : null}
        {retrievalLabel ? <p className="v6-note">{retrievalLabel}</p> : null}
        <h1>Remember this street?</h1>
        <p className="v6-future-copy">{copy}</p>
        <button type="button" className="v6-primary" onClick={onRevisit}>
          Revisit our memory
        </button>
        <button type="button" className="v6-chip" onClick={onKeep}>
          Let&apos;s keep wandering
        </button>
        <button type="button" className="v6-chip" onClick={onEnd}>
          End this wander
        </button>
      </div>
    </section>
  );
}
