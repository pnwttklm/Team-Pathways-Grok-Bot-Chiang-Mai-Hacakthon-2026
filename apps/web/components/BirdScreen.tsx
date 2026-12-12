"use client";

type BirdScreenProps = {
  onBack: () => void;
  onContinue: () => void;
  onKeep: () => void;
};

export function BirdScreen({ onBack, onContinue, onKeep }: BirdScreenProps) {
  return (
    <section className="bird" id="bird" aria-label="A little pause">
      <button type="button" className="bird-back" aria-label="Back to the walk" onClick={onBack}>
        ‹
      </button>
      <p className="bird-eyebrow">wonder · a little pause</p>
      <h1>listen for a moment.</h1>
      <div className="bird-well" role="status">
        <p className="bird-fallback">
          <strong>Fallback.</strong> Birdsong unavailable. No recording is shipped, and no bird
          identification provider is connected. Nothing is being recorded.
        </p>
      </div>
      <div className="bird-buzz">
        <span className="bird-orb" aria-hidden>
          ✧
        </span>
        <strong>Buzz</strong>
      </div>
      <p className="bird-copy">
        Nothing to look up. Nothing to rush towards. Just you, the trees and the birds.
      </p>
      <button type="button" className="bird-keep" onClick={onKeep}>
        Keep this moment ↗
      </button>
      <button type="button" className="bird-continue" onClick={onContinue}>
        Continue our walk
      </button>
    </section>
  );
}
