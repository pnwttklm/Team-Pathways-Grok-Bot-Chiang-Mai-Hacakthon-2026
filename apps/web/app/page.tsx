"use client";

import { useEffect, useState } from "react";

type Health = {
  status: string;
  service: string;
  providers: Record<string, boolean>;
};

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Health check failed (${response.status})`);
        }
        return (await response.json()) as Health;
      })
      .then(setHealth)
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("API health check is not reachable yet.");
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-[19px] pt-[61px] pb-10">
      <p className="font-hand text-[32px] leading-[1.2] tracking-[-1.8px] text-purple -rotate-2">
        Pathways<span>.</span>
      </p>
      <h1 className="mt-6 font-hand text-[28px] font-medium tracking-[-1px] text-purple">
        hello, walker.
      </h1>
      <p className="mt-3 text-[15px] leading-[1.45] text-purple">
        Spike A hello-world. Theme tokens from the V4 design reference. Provider
        checks show whether keys are configured, never the values.
      </p>
      <section className="mt-8 rounded-glass border border-glass-border bg-glass p-4 backdrop-blur-[18px]">
        <p className="text-[12px] font-[550] tracking-[0.2px] text-purple">
          API health
        </p>
        {error ? (
          <p className="mt-2 text-[14px] leading-[1.45] text-body-2">{error}</p>
        ) : health ? (
          <div className="mt-2 space-y-1 text-[14px] leading-[1.45]">
            <p>
              {health.service}: {health.status}
            </p>
            <ul className="mt-2 text-[12px] text-muted">
              {Object.entries(health.providers).map(([name, configured]) => (
                <li key={name}>
                  {name}: {configured ? "configured" : "missing"}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-2 text-[14px] text-muted">Checking /api/health…</p>
        )}
      </section>
    </main>
  );
}
