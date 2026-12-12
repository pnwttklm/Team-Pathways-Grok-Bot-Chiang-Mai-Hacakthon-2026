"use client";

import { useState } from "react";
import { v6Photo, type V6Stop } from "@/components/v6Stops";

export default function V6Place({
  stop,
  onClose,
  onPrimary,
}: {
  stop: V6Stop;
  onClose: () => void;
  onPrimary: () => void;
}) {
  const [index, setIndex] = useState(0);
  const photo = stop.photos[index] ?? stop.photos[0];

  return (
    <div className="v6-place" role="dialog" aria-label={stop.title}>
      <button type="button" className="v6-place-back" aria-label="Close place" onClick={onClose} />
      <div className="v6-place-card">
        <div className="v6-handle" />
        <button type="button" className="v6-close" aria-label="Close place" onClick={onClose}>
          ×
        </button>
        <h2>{stop.title}</h2>
        <p className="v6-kind">{stop.kind}</p>
        {/* Prototype photographs, not generated images. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="v6-hero" alt={`${stop.title} · trip photo ${index + 1}`} src={v6Photo(photo)} />
        {stop.photos.length > 1 ? (
          <div className="v6-strip">
            {stop.photos.map((item, key) => (
              <button
                key={item}
                type="button"
                className={key === index ? "current" : undefined}
                aria-label={`View photograph ${key + 1}`}
                onClick={() => setIndex(key)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v6Photo(item)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        ) : null}
        <p>{stop.copy}</p>
        <button type="button" className="wander-start v6-place-go" onClick={onPrimary}>
          {stop.primary}
        </button>
      </div>
    </div>
  );
}
