import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

function allowed(gate: string) {
  const expected = process.env.PATHWAYS_CONVEX_GATE;
  if (!expected || gate !== expected) {
    throw new Error("unauthorized");
  }
}

export const put = mutation({
  args: { gate: v.string(), id: v.string(), ownerId: v.string(), payload: v.string() },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const existing = await ctx.db
      .query("journeys")
      .withIndex("by_journey", (q) => q.eq("id", args.id))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { ownerId: args.ownerId, payload: args.payload });
    } else {
      await ctx.db.insert("journeys", { id: args.id, ownerId: args.ownerId, payload: args.payload });
    }
    return args.id;
  },
});

export const get = query({
  args: { gate: v.string(), id: v.string() },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const existing = await ctx.db
      .query("journeys")
      .withIndex("by_journey", (q) => q.eq("id", args.id))
      .unique();
    return existing?.payload ?? "";
  },
});

export const putEvent = mutation({
  args: { gate: v.string(), eventId: v.string(), payload: v.string() },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const existing = await ctx.db
      .query("events")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { payload: args.payload });
    } else {
      await ctx.db.insert("events", { eventId: args.eventId, payload: args.payload });
    }
    return args.eventId;
  },
});

export const getEvent = query({
  args: { gate: v.string(), eventId: v.string() },
  handler: async (ctx, args) => {
    allowed(args.gate);
    const existing = await ctx.db
      .query("events")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .unique();
    return existing?.payload ?? "";
  },
});
