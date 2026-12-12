"use client";

type ClosingScreenProps = {
  onNewWander: () => void;
};

export function ClosingScreen({ onNewWander }: ClosingScreenProps) {
  return (
    <section className="closing" id="closing" aria-label="Closing">
      <h1>Pathways.</h1>
      <svg className="closing-path" viewBox="0 0 300 100" aria-hidden>
        <path
          d="M8 75 Q40 85 65 43 T120 48 Q145 90 172 45 T290 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="8" cy="75" r="5" />
        <circle cx="290" cy="18" r="5" />
      </svg>
      <h2>
        Don’t just get there.
        <br />
        Be there.
      </h2>
      <p>Wander. Wonder. Remember.</p>
      <button type="button" className="closing-next" onClick={onNewWander}>
        start a new wander
      </button>
    </section>
  );
}
