import { passwordHash, requireStaff } from "@/lib/grooming/auth";
import { permissions, type Member } from "@/lib/grooming/team";
import { sbInsert, sbPatch, sbSelect } from "@/lib/grooming/supabase-rest";
import { ok, fail, readJson, stringField } from "@/lib/grooming/api-helpers";
export async function GET() {
  try {
    const me = await requireStaff();
    const members = await sbSelect<Member>("grooming_staff", {
      select: me.id === "owner" ? "id,name,login,permissions,rate,active,revision" : "id,name,active",
      order: "name",
    });
    return ok({ me, members });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request) {
  try {
    await requireStaff("owner");
    const input = await readJson(req);
    if (input.action === "assign") {
      const members = await sbSelect<Member>("grooming_staff", { active: "eq.true", select: "id" });
      const ids = input.ids;
      if (!Array.isArray(ids) || !ids.every((id) => members.some((m) => m.id === id)))
        throw Error("请核对员工");
      if (
        !(await sbPatch("grooming_sessions", { id: "eq." + stringField(input, "visit") }, { staff_ids: ids }))
      )
        throw Error("找不到服务记录");
      return ok();
    }
    const b = input,
      login = stringField(b, "login").toLowerCase(),
      name = stringField(b, "name"),
      id = stringField(b, "id");
    const rate = Number(b.rate);
    const password = typeof b.password === "string" ? b.password : "";
    if (
      !/^[a-z0-9_.-]{2,48}$/.test(login) ||
      login === "owner" ||
      !name ||
      !Number.isInteger(rate) ||
      rate < 0 ||
      rate > 10000
    )
      throw Error("请检查账号、姓名和提成率");
    if ((!id || password) && (password.length < 12 || password.length > 256))
      throw Error("密码长度须为 12–256 位");
    const grants = Array.isArray(b.permissions) ? b.permissions : [];
    const patch = {
      login,
      name,
      rate,
      active: b.active === true,
      permissions: Object.keys(permissions).filter((k) => grants.includes(k)),
      revision: crypto.randomUUID(),
      ...(password && { password_hash: await passwordHash(password) }),
    };
    if (id) {
      if (
        !(await sbPatch(
          "grooming_staff",
          { id: "eq." + id, revision: "eq." + stringField(b, "revision") },
          patch,
        ))
      )
        throw Error("员工资料已更新，请刷新后重试");
    } else await sbInsert("grooming_staff", patch);
    return ok();
  } catch (e) {
    return fail(e);
  }
}
