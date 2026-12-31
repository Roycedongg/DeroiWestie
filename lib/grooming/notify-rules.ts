export const emailValid = (value?: string | null) =>
  !!value && /^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(value);
export function voiceConfirmed(digit?: string, speech?: string) {
  return (
    digit === "1" || /^(yes|confirm|confirmed|one|i confirm|yes i confirm)[.!]?$/i.test(speech?.trim() || "")
  );
}
export function isOptOut(answer: string) {
  return /^(stop|stopall|unsubscribe|cancel|end|quit|revoke|optout|退订)$/i.test(answer.trim());
}
export function contactHours(now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Vancouver",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return hour >= 9 && hour < 20;
}
