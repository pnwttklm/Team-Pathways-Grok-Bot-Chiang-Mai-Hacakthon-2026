"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import CafeWalk from "@/components/CafeWalk";

const PrototypeScenes = dynamic(() => import("@/components/PathwaysApp"));
const sceneHashes = new Set([
  "wonder", "story", "save", "9", "scene9", "memory", "detail", "future", "a", "closing", "b",
]);

function subscribeToLocation(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function isPrototypeScene() {
  return Boolean(new URLSearchParams(window.location.search).get("scene")) ||
    sceneHashes.has(window.location.hash.slice(1).toLowerCase());
}

export default function Home() {
  const showScene = useSyncExternalStore(subscribeToLocation, isPrototypeScene, () => false);
  return showScene ? <PrototypeScenes /> : <CafeWalk />;
}
