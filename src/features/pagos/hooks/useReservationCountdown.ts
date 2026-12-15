"use client";

import { useEffect, useState } from "react";

export function useReservationCountdown(expiresAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  if (!expiresAt) return { remainingSeconds: null, expired: false, label: "" };
  const seconds = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 1000));
  return {
    remainingSeconds: seconds,
    expired: seconds <= 0,
    label: `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`,
  };
}