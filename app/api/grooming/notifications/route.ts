import { dispatch, finish, mobile, reply } from "@/lib/grooming/delivery";
import { ok, fail, readJson, stringField } from "@/lib/grooming/api-helpers";
import { sbSelect } from "@/lib/grooming/supabase-rest";
export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const group = stringField(body, "group");
    if (group && !/^[a-f0-9-]{36}$/.test(group)) throw Error("无效链接");
    if (body.action === "confirm" && group) {
      const [row] = await sbSelect<{ payload: { time: string } }>("grooming_messages", {
        group_id: "eq." + group,
        kind: "eq.pickup",
        state: "in.(sent,sending,manual,confirmed)",
      });
      if (!row || Date.parse(row.payload.time) + 3600000 < Date.now()) throw Error("接回提醒已失效");
      await finish(group, "confirmed");
      return ok();
    }
    const key = process.env.GROOMING_CALLBACK_KEY;
    if (!key || req.headers.get("authorization") !== "Bearer " + key)
      return new Response(null, { status: 401 });
    if (body.action === "dispatch") return ok({ count: await dispatch() });
    return ok({
      confirmed: await reply(
        mobile(stringField(body, "phone")),
        stringField(body, "answer"),
        group || undefined,
      ),
    });
  } catch (e) {
    return fail(e);
  }
}
