import { requireStaff, checkAssignment } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField } from "@/lib/grooming/api-helpers";
import { emailValid, contactHours } from "@/lib/grooming/notify-rules";
import {
  checkMail,
  emailReady,
  dispatch,
  draft,
  enqueue,
  finish,
  mobile,
  published,
  ready,
  type Message,
} from "@/lib/grooming/delivery";
import {
  getStaffSessionBundle,
  listDashboardSessions,
  getPublicSessionBundle,
} from "@/lib/grooming/repository";
import { getPublicBaseUrl } from "@/lib/grooming/config";
import { sbPatch, sbSelect } from "@/lib/grooming/supabase-rest";
import { check } from "@/lib/grooming/ledger";
import { localDay } from "@/lib/grooming/workspace";
export async function GET() {
  try {
    await requireStaff("owner");
    return ok({ email: emailReady(), smtp: await checkMail(), sms: ready() });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request) {
  try {
    const staff = await requireStaff("reports");
    const body = await readJson(req),
      id = stringField(body, "id"),
      action = stringField(body, "action");
    await checkAssignment(staff, id);
    const { session, customer, dog } = await getStaffSessionBundle(id);
    const messages = await sbSelect<Message>("grooming_messages", {
      "payload->sessions": "cs." + JSON.stringify([id]),
      order: "created_at.desc",
      limit: 30,
    });
    const current = await published(id);
    if (action === "load") {
      const choices = (await listDashboardSessions()).filter(
        (v) =>
          v.customer.id === customer.id &&
          (v.session.id === id ||
            (localDay(v.session.appointment_at || v.session.created_at) ===
              localDay(session.appointment_at || session.created_at) &&
              ["ready", "checked_in", "in_progress", "completed"].includes(v.session.status))),
      );
      return ok({
        choices: choices.map((v) => ({ id: v.session.id, name: v.dog.name })),
        collected: session.collected_at,
        published: current?.published_at,
        ready: ready(),
        email: emailReady() && emailValid(customer.email),
        address: emailValid(customer.email) ? customer.email : null,
        phone: customer.phone,
        messages: messages.map((m) => ({
          kind: m.kind,
          state: m.state,
          group: m.group_id,
          time: m.payload.time,
        })),
      });
    }
    if (action === "collected") {
      check(session.status === "completed" || session.status === "ready", "服务尚未完成");
      await sbPatch("grooming_sessions", { id: "eq." + id }, { collected_at: new Date().toISOString() });
      for (const row of messages.filter((m) => m.kind === "pickup" && m.state !== "confirmed"))
        await finish(row.group_id, "cancelled");
      return ok();
    }
    if (action === "stop") {
      check(
        messages.some((m) => m.group_id === body.group && m.kind === "pickup"),
        "找不到接回通知",
      );
      await finish(String(body.group), "cancelled");
      return ok();
    }
    if (action === "publish" || action === "resend") {
      check(session.status === "completed", "请先完成美容");
      await getPublicSessionBundle(session.client_token, { completedOnly: true });
      if (body.send === true) {
        check(body.consent === true && (body.sms === true || body.email === true), "请确认发送渠道和许可");
        if (body.email === true)
          check(
            emailReady() && emailValid(customer.email) && customer.email === body.address,
            "请核对邮件地址和配置",
          );
        if (body.sms === true) {
          check(ready() && contactHours() && customer.phone === body.phone, "请核对号码和联系时段");
          mobile(customer.phone);
        }
      }
      let report = current;
      if (action === "publish") {
        const record = await draft(session.client_token, staff.id);
        report = await sbPatch<typeof record>(
          "grooming_reports",
          { id: "eq." + record.id },
          { published_at: new Date().toISOString() },
        );
      }
      check(report, "尚未发布报告");
      if (body.send === true) {
        const payload = {
          sessions: [id],
          names: dog.name,
          path: report.path,
          url: getPublicBaseUrl() + "/zh/grooming/live/" + session.client_token,
        };
        const group = crypto.randomUUID();
        if (body.sms === true) await enqueue("reportSMS", mobile(customer.phone), group, payload);
        if (body.email === true && customer.email)
          await enqueue("reportEmail", customer.email, group, payload);
      }
      return ok();
    }
    check(body.consent === true, "请确认联系许可");

    if (action === "retry") {
      const old = messages.find(
        (m) => m.group_id === body.group && m.kind === body.kind && m.state === "failed",
      );
      check(old && old.kind.startsWith("report") && old.payload.path === current?.path, "请核对报告版本");
      check(
        old.kind === "reportEmail"
          ? emailReady() && customer.email === body.address
          : ready() && customer.phone === body.phone && contactHours(),
        "请核对渠道与接收人",
      );
      await sbPatch(
        "grooming_messages",
        { id: "eq." + old.id, state: "eq.failed" },
        { state: "queued", due_at: new Date().toISOString() },
      );
      await dispatch(old.id);
      return ok();
    }
    check(
      ready() && contactHours() && customer.phone === body.phone,
      "请核对号码，短信开放时间为温哥华 09:00–20:00",
    );
    const target = mobile(customer.phone);
    check(action === "pickup" || action === "change", "操作无效");
    const ids = Array.isArray(body.ids) ? Array.from(new Set<string>(body.ids)) : [id];
    check(ids.includes(id) && ids.length <= 20, "请包含当前狗狗");
    await Promise.all(ids.map((i) => checkAssignment(staff, i)));
    const rows = await Promise.all(ids.map((i) => getStaffSessionBundle(i)));
    check(
      rows.every(
        (r) =>
          r.customer.id === customer.id &&
          !r.session.collected_at &&
          !["cancelled", "scheduled"].includes(r.session.status),
      ),
      "请核对到店状态和主人",
    );
    const minutes = Number(body.minutes);
    check(Number.isInteger(minutes) && minutes > 0 && minutes <= 480, "接回时间无效");
    const existing = messages.filter(
      (m) =>
        ["pickup", "change"].includes(m.kind) &&
        ["sent", "sending", "manual", "queued", "confirmed"].includes(m.state),
    );
    if (action === "change") {
      check(existing.length, "没有可变更的通知");
      const prev = existing[0];
      check(
        prev.payload.sessions.length === ids.length && ids.every((i) => prev.payload.sessions.includes(i)),
        "改时请勾选原通知中的所有狗狗",
      );
      await finish(prev.group_id, "cancelled");
      if (prev.kind === "change")
        await sbPatch("grooming_messages", { id: "eq." + prev.id }, { state: "cancelled" });
    } else check(!existing.length, "已发送提醒，请选择修改时间");
    await enqueue(action, target, crypto.randomUUID(), {
      sessions: ids,
      names: rows.map((r) => r.dog.name).join(" & "),
      time: new Date(Date.now() + minutes * 60000).toISOString(),
      voice: body.voice === true,
    });
    return ok();
  } catch (e) {
    return fail(e);
  }
}
