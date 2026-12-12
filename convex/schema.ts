import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  memories: defineTable({
    id: v.string(),
    ownerId: v.string(),
    journeyId: v.string(),
    placeId: v.string(),
    placeName: v.string(),
    observedFact: v.string(),
    reflection: v.string(),
    evidenceIds: v.array(v.string()),
    location: v.union(v.null(), v.object({ lat: v.number(), lng: v.number() })),
    savedAt: v.string(),
    retrieval: v.literal("keyword"),
  }).index("by_owner", ["ownerId"]),
  journeys: defineTable({
    id: v.string(),
    ownerId: v.string(),
    payload: v.string(),
  }).index("by_journey", ["id"]),
  events: defineTable({
    eventId: v.string(),
    payload: v.string(),
  }).index("by_event", ["eventId"]),
});
