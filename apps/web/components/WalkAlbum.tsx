"use client";

import { useRef, useState } from "react";
import { v6Photo } from "./v6Stops";

// The order matches the photo array in the Cozy Café HTML.
const photos = [
  "The brick wall at Tha Phae Gate",
  "Inside the café",
  "Illustrated takeaway cups",
  "The Design Week courtyard",
  "Courtyard in the afternoon light",
  "Shutters on the courtyard building",
  "A cat-shaped craft display",
  "Flowers beside the Design Week sign",
  "The monument outside the cultural centre",
  "Gold chedi at Wat Phra Singh",
  "Two bowls of khao soi",
  "Inside a local sign shop",
  "A quiet, tree-lined lane",
  "An arched doorway along the walk",
  "The signmaker at work",
];

export default function WalkAlbum() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const video = selected === photos.length;
  const title = selected === null ? "" : video ? "Birdsong in the lane" : photos[selected];

  return (
    <>
      <button type="button" aria-haspopup="dialog" className="min-h-11 px-2 text-sm text-purple"
        onClick={() => { setSelected(0); dialog.current?.showModal(); }}>
        Walk album
      </button>
      <dialog ref={dialog} className="walk-album" aria-label="Chiang Mai walk album"
        onClose={() => setSelected(null)}>
        {selected !== null && <>
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-hand text-2xl text-purple">Chiang Mai walk album</h2>
            <button type="button" aria-label="Close album" className="h-11 w-11 text-2xl" onClick={() => dialog.current?.close()}>×</button>
          </header>
          <figure>
            {video ? (
              <video controls playsInline preload="metadata" poster="/v6/img01.jpeg" src="/v6/birdsong.mp4" aria-label={title} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v6Photo(selected)} alt={title} />
            )}
            <figcaption className="my-2 text-sm" aria-live="polite">{title}</figcaption>
          </figure>
          <div className="album-thumbnails">
            {[...photos, "Play birdsong video"].map((label, i) => (
              <button key={label} type="button" aria-label={label} aria-pressed={selected === i} onClick={() => setSelected(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i === photos.length ? "/v6/img01.jpeg" : v6Photo(i)} alt="" />
                {i === photos.length && <span aria-hidden="true">▶</span>}
              </button>
            ))}
          </div>
        </>}
      </dialog>
    </>
  );
}
