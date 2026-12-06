// Telemetry helper with no browser dependencies, so it can be tested.

/**
 * How long since this browser last opened the game, as a rough band: "new",
 * "same day", "1 day", "2-7 days", "8-30 days" or "30+ days". Only the band
 * is sent; the date itself stays on the device. Visitor ids change every
 * day on purpose, so this is how the dashboard can see players coming back.
 */
export function returnBand(last: string | null, today: string): string {
  if (!last || !/^\d{4}-\d{2}-\d{2}$/.test(last)) return 'new';
  const days = Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return 'new';
  if (days === 0) return 'same day';
  if (days === 1) return '1 day';
  if (days <= 7) return '2-7 days';
  if (days <= 30) return '8-30 days';
  return '30+ days';
}
