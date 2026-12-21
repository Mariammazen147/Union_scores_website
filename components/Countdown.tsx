"use client";

import { useSyncExternalStore } from "react";

// One shared 1-second clock; null during server render to avoid hydration mismatches.
const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
const snapshot = () => Math.floor(Date.now() / 1000) * 1000;

export function Countdown({ to, label = "left", done = "Time's up ⏰" }: { to: string; label?: string; done?: string }) {
  const now = useSyncExternalStore(subscribe, snapshot, () => null);
  if (now === null) return <span className="countdown">…</span>;
  const ms = Date.parse(to) - now;
  if (ms <= 0) return <span className="countdown">{done}</span>;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="countdown" suppressHydrationWarning>
      {d > 0 && `${d}d `}{pad(h)}:{pad(m)}:{pad(sec)} {label}
    </span>
  );
}
