import twilio from "twilio";
import { callback, twilioReady } from "@/lib/grooming/twilio";
import { reply, mobile, finish, type Message } from "@/lib/grooming/delivery";
import { isOptOut, voiceConfirmed } from "@/lib/grooming/notify-rules";
import { sbInsert, sbPatch, sbSelect } from "@/lib/grooming/supabase-rest";
export async function POST(req: Request) {
  const deny = () => new Response(null, { status: 403 });
  if (!twilioReady()) return deny();
  const url = new URL(req.url);
  const data = Object.fromEntries(new URLSearchParams(await req.text()));
  if (
    data.AccountSid !== process.env.TWILIO_ACCOUNT_SID ||
    !twilio.validateRequest(
      process.env.TWILIO_AUTH_TOKEN!,
      req.headers.get("x-twilio-signature") || "",
      callback() + url.search,
      data,
    )
  )
    return deny();
  const group = url.searchParams.get("group"),
    status = url.searchParams.get("status");
  const xml = (s = "") =>
    new Response("<Response>" + s + "</Response>", { headers: { "Content-Type": "text/xml" } });
  if (status) {
    if (!/^[a-f0-9-]{36}$/.test(status)) return deny();
    if (
      ["failed", "undelivered", "canceled", "busy", "no-answer"].includes(
        data.MessageStatus || data.CallStatus,
      )
    ) {
      await sbPatch(
        "grooming_messages",
        { id: "eq." + status, state: "in.(sending,sent)", target: "eq." + data.To },
        { state: "failed" },
      );
    }
    return new Response(null, { status: 204 });
  }
  if (group) {
    if (!/^[a-f0-9-]{36}$/.test(group) || data.From !== process.env.TWILIO_PHONE_NUMBER) return deny();
    const ok = voiceConfirmed(data.Digits, data.SpeechResult) && (await reply(mobile(data.To), "1", group));
    return xml(
      "<Say>" +
        (ok ? "Thank you. Pickup confirmed." : "Please check your text message to confirm.") +
        "</Say>",
    );
  }
  if (data.To !== process.env.TWILIO_PHONE_NUMBER) return deny();
  const target = mobile(data.From);
  const answer = (data.OptOutType || data.Body || "").trim();
  if (isOptOut(answer)) {
    await sbInsert("grooming_messages", {
      target,
      group_id: crypto.randomUUID(),
      kind: "optout",
      payload: { sessions: [], names: "" },
      state: "blocked",
    });
    const rows = await sbSelect<Message>("grooming_messages", {
      target: "eq." + target,
      kind: "eq.pickup",
      state: "in.(queued,sending,sent,manual)",
    });
    for (const r of rows) await finish(r.group_id, "cancelled");
  } else if (/^(START|UNSTOP)$/i.test(answer)) {
    await sbPatch(
      "grooming_messages",
      { target: "eq." + target, kind: "eq.optout", state: "eq.blocked" },
      { state: "released" },
    );
  } else if (answer === "1") await reply(target, answer);
  return xml();
}
