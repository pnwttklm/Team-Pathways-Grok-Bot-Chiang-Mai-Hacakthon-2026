"use client";

function Orb() {
  return (
    <span className="wonder-orb v6-orb-sm" aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d="M12 1.4c.35 3.7 1.55 5.35 5.1 6.6C13.55 9.25 12.35 10.9 12 14.6c-.35-3.7-1.55-5.35-5.1-6.6C10.45 6.75 11.65 5.1 12 1.4z" />
        <path d="M18.2 13.2c.18 1.5.7 2.15 2.1 2.6-1.4.45-1.92 1.1-2.1 2.6-.18-1.5-.7-2.15-2.1-2.6 1.4-.45 1.92-1.1 2.1-2.6z" />
      </svg>
    </span>
  );
}

export default function SaveScreen({
  photo,
  placeName,
  meta,
  reflection,
  saving,
  onReflection,
  onBack,
  onSave,
}: {
  photo: string | null;
  placeName: string;
  meta: string;
  reflection: string;
  saving: boolean;
  onReflection: (value: string) => void;
  onBack: () => void;
  onSave: () => void;
}) {
  return (
    <section className="v6-save">
      <button type="button" className="wonder-back" aria-label="Back to the story" onClick={onBack}>
        ‹
      </button>
      <p className="v6-eyebrow">A moment worth keeping</p>
      <h1>a moment to keep.</h1>
      <div className="v6-memoryphoto">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={`${placeName}, Chiang Mai`} />
        ) : null}
      </div>
      <h2>{placeName}</h2>
      <p className="v6-muted v6-place-meta">{meta}</p>
      <label className="v6-muted" htmlFor="reflection">
        How did this moment feel?
      </label>
      <textarea
        id="reflection"
        className="v6-field"
        rows={3}
        value={reflection}
        onChange={(event) => onReflection(event.target.value)}
      />
      <div className="v6-buzz v6-buzz-save">
        <Orb />
        <p>I&apos;ll remember this with you, Woody.</p>
      </div>
      <button type="button" className="v6-primary" disabled={saving || !reflection.trim()} onClick={onSave}>
        {saving ? "Saving…" : "Save to our memories"}
      </button>
    </section>
  );
}
