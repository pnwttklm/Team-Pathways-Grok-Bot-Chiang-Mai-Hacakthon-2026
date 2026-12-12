/** Prototype 06 photo indexes. img00 is the splash; img01 is the birdsong poster; photos[n] is img{n+2}.jpeg. */

export type V6Stop = {
  id: number;
  title: string;
  kind: string;
  photos: number[];
  copy: string;
  primary: string;
  action: "close" | "wonder" | "bird";
};

export const V6_STOPS: V6Stop[] = [
  {
    id: 0,
    title: "cozy café",
    kind: "coffee & local living",
    photos: [2, 1],
    copy: "A slow coffee stop. Even the takeaway cups have little hand-drawn characters.",
    primary: "back to our walk",
    action: "close",
  },
  {
    id: 1,
    title: "chiang mai design week",
    kind: "City Arts & Cultural Centre · 5–13 Dec 2026",
    photos: [7, 3, 4, 5, 6, 8],
    copy: "Today is the second-last day of Design Week. Explore the courtyard, local craft and playful installations.",
    primary: "Continue to Wat Phra Singh ↗",
    action: "wonder",
  },
  {
    id: 2,
    title: "wat phra singh",
    kind: "heritage & architecture",
    photos: [9],
    copy: "Take a closer look at the golden chedi and the elephant at its base.",
    primary: "Wonder with Buzz ↗",
    action: "wonder",
  },
  {
    id: 3,
    title: "tha phae gate",
    kind: "where our walk began",
    photos: [0],
    copy: "The red brick gateway into the old city.",
    primary: "back to our walk",
    action: "close",
  },
  {
    id: 4,
    title: "khao soi khun yai",
    kind: "lunch · northern Thai food",
    photos: [10],
    copy: "Two bowls of khao soi, crispy noodles and iced drinks. A delicious ending.",
    primary: "back to our walk",
    action: "close",
  },
  {
    id: 5,
    title: "a quiet little lane",
    kind: "a moment of birdsong",
    photos: [12],
    copy: "A green corner of Chiang Mai. A chance to slow down.",
    primary: "Listen to the birds ↗",
    action: "bird",
  },
  {
    id: 6,
    title: "along the way",
    kind: "local craftsmanship",
    photos: [11, 14, 13],
    copy: "Little details from our walk: a signmaker at work and the old city architecture.",
    primary: "back to our walk",
    action: "close",
  },
];

export function v6Stop(id: number): V6Stop | null {
  return V6_STOPS.find((stop) => stop.id === id) ?? null;
}

export function v6Photo(photoIndex: number): string {
  return `/v6/img${String(photoIndex + 2).padStart(2, "0")}.jpeg`;
}
