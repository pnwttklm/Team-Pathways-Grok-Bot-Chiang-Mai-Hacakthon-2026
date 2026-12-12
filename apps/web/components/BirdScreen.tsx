"use client";

import { useState } from "react";

type BirdScreenProps = {
  onBack: () => void;
  onContinue: () => void;
  onKeep: () => void;
};

export function BirdScreen({ onBack, onContinue, onKeep }: BirdScreenProps) {
  const [failed, setFailed] = useState(false);

  return (
    <section className="bird" id="bird" aria-label="A little pause">
      <button type="button" className="bird-back" aria-label="Back to the walk" onClick={onBack}>
        ‹
      </button>
      <p className="bird-eyebrow">wonder · a little pause</p>
      <h1>listen for a moment.</h1>
      {failed ? (
        <div className="bird-well" role="status">
          <p className="bird-fallback">
            <strong>Birdsong fallback.</strong> The recording could not play. Nothing is being recorded.
          </p>
        </div>
      ) : (
        <video
          className="bird-video"
          controls
          playsInline
          preload="metadata"
          poster="/v6/img01.jpeg"
          src="/v6/birdsong.mp4"
          onError={() => setFailed(true)}
        />
      )}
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
