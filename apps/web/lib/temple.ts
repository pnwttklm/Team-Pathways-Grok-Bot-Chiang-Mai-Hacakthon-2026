/** Pitch scene 6. The photo is the prototype's Wat Phra Singh image (public/v6/img11.jpg). */
export const TEMPLE_PHOTO = "/v6/img11.jpg";

export const TEMPLE_NAME = "Wat Phra Singh";

/** Shown on the save screen. The hackathon day in Chiang Mai. */
export const TEMPLE_META = "Chiang Mai · 12 Dec 2026";

export const TEMPLE_FEELING = "A quiet morning, golden light and a moment to slow down.";

/**
 * Temple grounds, used only as the memory's place point so a save has a location.
 * It is not a walking route and is not drawn on the map.
 */
export const TEMPLE_POINT = { lat: 18.78835, lng: 98.9817 };

export const TEMPLE_STORY = [
  "This is Wat Phra Singh, one of Chiang Mai’s historic temples. Its golden chedi and ornate Lanna architecture are worth a closer look.",
  "Notice the golden elephant projecting from the base of the chedi. What catches your eye first?",
];

export const TEMPLE_MORE = "The temple is closely associated with the Phra Singh Buddha image.";

export const DEMO_PILL = "◉  Photo view · demo";

export function isTemplePhoto(photo: string | null): boolean {
  return photo === TEMPLE_PHOTO;
}
