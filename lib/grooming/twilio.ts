import twilio from "twilio";
import { getPublicBaseUrl } from "./config";
import { sbSelect } from "./supabase-rest";
import { contactHours } from "./notify-rules";
import type { Message } from "./delivery";
export const callback = () => getPublicBaseUrl() + "/api/grooming/notifications/twilio";
export function twilioReady() {
  const e = process.env;
  return !!(e.TWILIO_ACCOUNT_SID && e.TWILIO_AUTH_TOKEN && /^\+1\d{10}$/.test(e.TWILIO_PHONE_NUMBER || ""));
}
export async function transmit(m: Message, text: string) {
  if (!contactHours()) throw Error("不在联系时段");
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_PHONE_NUMBER: from } = process.env;
  if (!sid || !token || !from) throw Error("未配置 Twilio");
  const [block] = await sbSelect("grooming_messages", {
    target: "eq." + m.target,
    kind: "eq.optout",
    state: "eq.blocked",
    select: "id",
    limit: 1,
  });
  if (block) throw Error("已退订");
  const client = twilio(sid, token, { timeout: 15000, autoRetry: false });
  const statusCallback = callback() + "?status=" + m.id;
  const to = m.target;
  if (m.kind !== "call")
    return (
      await client.messages.create({ to, from, body: text + " Reply STOP to opt out.", statusCallback })
    ).sid;
  const response = new twilio.twiml.VoiceResponse();
  const gather = response.gather({
    input: ["speech", "dtmf"],
    numDigits: 1,
    timeout: 6,
    speechTimeout: "auto",
    action: callback() + "?group=" + m.group_id,
    method: "POST",
    language: "en-US",
  });
  gather.say(
    { voice: "Polly.Joanna-Neural" },
    "This is an automated call from DeRoi Grooming. " + text + " You may also say yes to confirm.",
  );
  response.hangup();
  return (
    await client.calls.create({
      to,
      from,
      twiml: response.toString(),
      timeout: 25,
      statusCallback,
      statusCallbackEvent: ["completed"],
    })
  ).sid;
}
