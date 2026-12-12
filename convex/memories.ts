import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const location = v.union(v.null(), v.object({ lat: v.number(), lng: v.number() }));

function allowed(gate: string) {
  const expected = process.env.PATHWAYS_CONVEX_GATE;
  if (!expected || gate !== expected) {
    throw new Error("unauthorized");
  }
}

export const save = mutation({
  args: {
    gate: v.string(),
    id: v.string(),
    ownerId: v.string(),
    journeyId: v.string(),
    placeId: v.string(),
    placeName: v.string(),
    observedFact: v.string(),
    reflection: v.string(),
    evidenceIds: v.array(v.string()),
    location,
    savedAt: v.string(),
  },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const { gate: _gate, ...doc } = args;
    await ctx.db.insert("memories", { ...doc, retrieval: "keyword" });
    return doc.id;
  },
});

export const list = query({
  args: { gate: v.string(), ownerId: v.string(), query: v.string() },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const rows = await ctx.db
      .query("memories")
      .withIndex("by_owner", (q) => q.eq("ownerId", args.ownerId))
      .take(64);
    const needle = args.query.trim().toLowerCase();
    const matched = needle
      ? rows.filter((row) =>
          [row.placeName, row.placeId, row.observedFact, row.reflection]
            .join(" ")
            .toLowerCase()
            .includes(needle),
        )
      : rows;
    return matched.map((row) => ({
      id: row.id,
      ownerId: row.ownerId,
      journeyId: row.journeyId,
      placeId: row.placeId,
      placeName: row.placeName,
      observedFact: row.observedFact,
      reflection: row.reflection,
      evidenceIds: row.evidenceIds,
      location: row.location,
      savedAt: row.savedAt,
      retrieval: row.retrieval,
    }));
  },
});

export const remove = mutation({
  args: { gate: v.string(), ownerId: v.string(), id: v.string() },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const rows = await ctx.db
      .query("memories")
      .withIndex("by_owner", (q) => q.eq("ownerId", args.ownerId))
      .take(64);
    const found = rows.find((row) => row.id === args.id);
    if (!found) return false;
    await ctx.db.delete(found._id);
    return true;
  },
});
