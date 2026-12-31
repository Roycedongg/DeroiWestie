import { sbInsert, sbPatch, sbSelect, createSignedUrl, uploadGroomingObject } from "./supabase-rest";
import { getCustomer, getPublicSessionBundle, getSessionById } from "./repository";
import { groomingReport } from "./report";
import { getPublicBaseUrl } from "./config";
import { staffTime } from "./workspace";
import { check } from "./ledger";
import { send as schedule } from "@vercel/queue";
import { transmit, twilioReady } from "./twilio";
import { emailValid } from "./notify-rules";
import nodemailer from "nodemailer";

type Report = { id: string; path: string; session_id: string; published_at: string | null };
type Kind = "pickup" | "change" | "call" | "follow" | "reportSMS" | "reportEmail";
export type Message = {
  id: string;
  group_id: string;
  target: string;
  kind: Kind;
  state: string;
  due_at: string;
  payload: { sessions: string[]; names: string; time?: string; url?: string; path?: string; voice?: boolean };
};
const live = () => process.env.VERCEL_ENV === "production" && getPublicBaseUrl().startsWith("https://");
export const ready = () => live() && process.env.GROOMING_SEND_ENABLED === "true" && twilioReady();
export const emailReady = () =>
  live() &&
  process.env.GROOMING_EMAIL_ENABLED !== "false" &&
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
function transport() {
  const port = Number(process.env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000,
    socketTimeout: 20000,
    greetingTimeout: 10000,
  });
}
export async function checkMail() {
  if (!emailReady()) return false;
  const smtp = transport();
  try {
    return await smtp.verify();
  } catch {
    return false;
  } finally {
    smtp.close();
  }
}
export async function published(session_id: string) {
  return (
    await sbSelect<Report>("grooming_reports", {
      session_id: "eq." + session_id,
      published_at: "not.is.null",
      order: "published_at.desc",
      limit: 1,
    })
  )[0];
}
export async function draft(token: string, author: string) {
  const bundle = await getPublicSessionBundle(token, { completedOnly: true });
  const pdf = await groomingReport(bundle);
  const path = "reports/" + bundle.session.id + "/" + crypto.randomUUID() + ".pdf";
  await uploadGroomingObject(path, new File([pdf], "report.pdf", { type: "application/pdf" }));
  return sbInsert<Report>("grooming_reports", { session_id: bundle.session.id, path, author });
}
export async function reportBytes(path: string) {
  const url = await createSignedUrl(path, 60);
  check(url, "无法读取报告");
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  check(r.ok, "无法读取报告");
  return new Uint8Array(await r.arrayBuffer());
}
export async function enqueue(
  kind: Kind,
  target: string,
  group_id: string,
  payload: Message["payload"],
  delay = 0,
) {
  const row = await sbInsert<Message>("grooming_messages", {
    kind,
    target,
    group_id,
    payload,
    due_at: new Date(Date.now() + delay).toISOString(),
  });
  if (delay) {
    try {
      await schedule(
        "grooming-followup",
        { id: row.id },
        { delaySeconds: Math.ceil(delay / 1000), idempotencyKey: row.id },
      );
    } catch {
      await sbPatch("grooming_messages", { id: "eq." + row.id, state: "eq.queued" }, { state: "failed" });
    }
  } else await dispatch(row.id);
  return row;
}
export async function finish(group: string, state: string) {
  await sbPatch(
    "grooming_messages",
    {
      group_id: "eq." + group,
      kind: "in.(pickup,call,follow)",
      state: "in.(queued,sent,sending,manual,failed)",
    },
    { state },
  );
}
export function mobile(value: string | null) {
  const phone = value?.replace(/[\s().-]/g, "").replace(/^\+?1(?=\d{10}$)/, "") || "";
  check(/^\d{10}$/.test(phone), "请先核实加拿大或美国手机号码");
  return "+1" + phone;
}
export async function reply(target: string, answer: string, group?: string) {
  const waiting = await sbSelect<Message>("grooming_messages", {
    target: "eq." + target,
    kind: "eq.pickup",
    state: "in.(sent,manual,sending)",
    created_at: "gte." + new Date(Date.now() - 9 * 3600000).toISOString(),
    ...(group ? { group_id: "eq." + group } : {}),
  });
  if (!waiting.length) return false;
  const confirmed =
    waiting.length === 1 &&
    answer.trim() === "1" &&
    Date.parse(waiting[0].payload.time || "") + 3600000 > Date.now();
  for (const row of waiting) await finish(row.group_id, confirmed ? "confirmed" : "manual");
  return confirmed;
}
async function send(m: Message) {
  const { payload: p, kind, target } = m;
  check(kind === "reportEmail" ? emailReady() : ready(), "外发未启用");
  const sessions = await Promise.all(p.sessions.map((id) => getSessionById(id, true)));
  const customer = await getCustomer(sessions[0].customer_id);
  check(
    sessions.every((s) => s.customer_id === customer.id) &&
      target === (kind === "reportEmail" ? customer.email : mobile(customer.phone)),
    "接收人已变更，请重新核对",
  );
  if (!kind.startsWith("report"))
    check(
      sessions.every((s) => !s.collected_at && s.status !== "cancelled"),
      "已接走或已取消",
    );
  if (kind.startsWith("report")) {
    const current = await published(p.sessions[0]);
    check(current && current.path === p.path, "报告已变更");
    await getPublicSessionBundle(sessions[0].client_token, { completedOnly: true });
  }
  if (kind === "reportEmail") {
    check(p.path && emailValid(target), "邮件配置或地址无效");
    const smtp = transport();
    try {
      const sent = await smtp.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: target,
        subject: "DeRoi · Grooming report",
        text:
          "Your grooming report is attached. Thank you for visiting DeRoi Grooming.\n" +
          (process.env.GROOMING_CONTACT || getPublicBaseUrl()),
        attachments: [{ filename: "DeRoi.pdf", content: Buffer.from(await reportBytes(p.path)) }],
      });
      return sent.messageId;
    } finally {
      smtp.close();
    }
  }
  const time = p.time ? staffTime(p.time, true) : "";
  const pickup = "DeRoi Grooming: " + p.names + " will be ready for pickup at " + time + ".";
  const text =
    kind === "reportSMS"
      ? "DeRoi Grooming: Your grooming report is ready. " + p.url
      : kind === "call"
        ? pickup + " Press 1 to confirm."
        : kind === "change"
          ? "Updated pickup time. " + pickup
          : pickup + " Reply 1 or confirm here: " + getPublicBaseUrl() + "/zh/grooming/confirm/" + m.group_id;
  return transmit(m, text);
}
export async function dispatch(id?: string) {
  if (!ready() && !emailReady()) return 0;
  const batch = await sbSelect<Message>("grooming_messages", {
    ...(id ? { id: "eq." + id } : {}),
    state: "eq.queued",
    due_at: "lte." + new Date().toISOString(),
    order: "due_at",
    limit: 10,
  });
  for (const m of batch) {
    const query = { id: "eq." + m.id, state: "eq.sending" };
    if (!(await sbPatch("grooming_messages", { id: query.id, state: "eq.queued" }, { state: "sending" })))
      continue;
    try {
      if (m.kind === "pickup" || m.kind === "change")
        check(Date.parse(m.payload.time || "") > Date.now(), "接回时间已过");
      if (m.kind === "call" || m.kind === "follow") {
        const [parent] = await sbSelect<Message>("grooming_messages", {
          group_id: "eq." + m.group_id,
          kind: "eq.pickup",
        });
        if (!parent || parent.state !== "sent" || Date.parse(m.payload.time || "") <= Date.now()) {
          await sbPatch("grooming_messages", query, { state: "cancelled" });
          continue;
        }
      }
      const provider_id = await send(m);
      const saved = await sbPatch("grooming_messages", query, { state: "sent", provider_id });
      if (!saved && m.kind !== "call") continue;
      if (m.kind === "pickup" && m.payload.voice)
        await enqueue("call", m.target, m.group_id, m.payload, 600000);
      if (m.kind === "call") await enqueue("follow", m.target, m.group_id, m.payload, 120000);
      if (m.kind === "follow")
        await sbPatch(
          "grooming_messages",
          { group_id: "eq." + m.group_id, kind: "eq.pickup", state: "eq.sent" },
          { state: "manual" },
        );
    } catch {
      await sbPatch("grooming_messages", query, { state: "failed" });
      if (m.kind === "call") await enqueue("follow", m.target, m.group_id, m.payload, 120000).catch(() => {});
    }
  }
  return batch.length;
}
