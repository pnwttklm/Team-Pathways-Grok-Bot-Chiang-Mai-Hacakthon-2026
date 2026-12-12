"use client";

import type { Evidence } from "@/lib/api";
import BuzzMuteButton, { type BuzzMuteControl } from "./BuzzMuteButton";

function Orb() {
  return (
    <span className="wonder-orb" aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d="M12 1.4c.35 3.7 1.55 5.35 5.1 6.6C13.55 9.25 12.35 10.9 12 14.6c-.35-3.7-1.55-5.35-5.1-6.6C10.45 6.75 11.65 5.1 12 1.4z" />
        <path d="M18.2 13.2c.18 1.5.7 2.15 2.1 2.6-1.4.45-1.92 1.1-2.1 2.6-.18-1.5-.7-2.15-2.1-2.6 1.4-.45 1.92-1.1 2.1-2.6z" />
      </svg>
    </span>
  );
}

export default function StoryScreen({
  photo,
  paragraphs,
  fallback,
  more,
  asking,
  sources,
  onBack,
  onMore,
  onMap,
  onRemember,
  onWander,
  onMemory,
  voiceControl,
  buzzMute,
}: {
  photo: string | null;
  paragraphs: string[];
  fallback: boolean;
  more: string | null;
  asking: boolean;
  sources: Evidence[];
  onBack: () => void;
  onMore: () => void;
  onMap: () => void;
  onRemember: () => void;
  onWander: () => void;
  onMemory: () => void;
  voiceControl?: { label: string; status: string | null; disabled: boolean; onClick: () => void };
  buzzMute?: BuzzMuteControl;
}) {
  return (
    <section className="v6-story">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="Photo discussed with Buzz" className="v6-story-photo" />
      ) : (
        <div className="v6-story-photo v6-story-empty" />
      )}
      <button type="button" className="wonder-back" aria-label="Back to the photo" onClick={onBack}>
        ‹
      </button>
      <div className="v6-sheet">
        <div className="v6-handle" />
        <div className="v6-sheet-head">
          <Orb />
          <div>
            <strong>Buzz</strong>
            <p className="v6-muted">A little story for you</p>
          </div>
          {buzzMute ? <BuzzMuteButton {...buzzMute} /> : <span className="v6-eyebrow">Wonder</span>}
        </div>
        <h1>a little golden discovery.</h1>
        {fallback ? <p className="v6-fallback-label">Buzz fallback · prototype story</p> : null}
        {!fallback && paragraphs.length > 0 && !sources.length ? <p className="v6-note">No live source</p> : null}
        {asking && paragraphs.length === 0 ? <p className="v6-copy">Asking Buzz…</p> : null}
        {paragraphs.map((paragraph, index) => (
          <p key={`${index}-${paragraph.slice(0, 24)}`} className="v6-copy">
            {paragraph}
          </p>
        ))}
        {more ? <p className="v6-more">{more}</p> : null}
        {sources.length ? (
          <ul className="v6-sources">
            {sources.map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="v6-chips">
          <button type="button" className="v6-chip" disabled={asking} onClick={onMore}>
            {asking ? "Asking Buzz…" : "Tell me more"}
          </button>
          <button type="button" className="v6-chip" onClick={onMap}>
            Show on map
          </button>
          {voiceControl ? (
            <button type="button" className="v6-chip" disabled={voiceControl.disabled}
              onClick={voiceControl.onClick}>
              {voiceControl.label}
            </button>
          ) : null}
        </div>
        {voiceControl?.status ? <p className="v6-note" role="status">{voiceControl.status}</p> : null}
        <button type="button" className="v6-primary" onClick={onRemember}>
          {"☆ \u00a0 Remember this moment"}
        </button>
      </div>
      <nav className="wander-nav" aria-label="Primary">
        <button type="button" onClick={onWander}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M3 18Q9 6 15 12T21 3M3 18l5 1M21 3l-1 5" />
          </svg>
          Wander
        </button>
        <button type="button" className="on">
          <svg viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
          Wonder
        </button>
        <button type="button" onClick={onMemory}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 20S3 15 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 7-9 12-9 12Z" />
          </svg>
          Remember
        </button>
      </nav>
    </section>
  );
}
