import { cookies } from "next/headers";
import { createHmac, timingSafeEqual, randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { sbSelect } from "./supabase-rest";
import { owner, type Member, type Permission } from "./team";
const COOKIE_NAME = "deroi_grooming_staff";
const lifetime = 43200;
const derive = promisify(scrypt);
function sign(value: string) {
  const secret = process.env.GROOMING_SESSION_SECRET;
  if (!secret) throw Error("请配置 GROOMING_SESSION_SECRET");
  return createHmac("sha256", secret).update(value).digest("base64url");
}
function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export async function passwordHash(password: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + ((await derive(password, salt, 64)) as Buffer).toString("hex");
}
export async function authenticate(login: string, password: unknown) {
  if (typeof password !== "string" || !password || password.length > 256) return null;
  if (!login || login === "owner")
    return process.env.GROOMING_ADMIN_PASSWORD && equal(password, process.env.GROOMING_ADMIN_PASSWORD)
      ? owner
      : null;
  if (!/^[a-z0-9_.-]{2,48}$/.test(login)) return null;
  const [row] = await sbSelect<Member & { password_hash: string }>("grooming_staff", {
    login: "eq." + login,
    active: "eq.true",
  });
  const hash = await passwordHash(password, row?.password_hash.split(":")[0]);
  return row && equal(hash, row.password_hash) ? row : null;
}
export async function createStaffSessionCookie(member: Member) {
  const raw = [Date.now(), member.id, member.revision].join(".");
  (await cookies()).set(COOKIE_NAME, raw + "." + sign(raw), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: lifetime,
  });
}
export async function clearStaffSessionCookie() {
  (await cookies()).delete(COOKIE_NAME);
}
export async function currentStaff(): Promise<Member | null> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const [time, id, revision, signature, ...extra] = raw.split(".");
  const age = Date.now() - Number(time);
  if (
    extra.length ||
    !signature ||
    !(age >= 0 && age <= lifetime * 1000) ||
    !equal(signature, sign([time, id, revision].join(".")))
  )
    return null;
  if (id === owner.id) return owner;
  const [member] = await sbSelect<Member>("grooming_staff", {
    select: "id,name,login,permissions,rate,active,revision",
    id: "eq." + id,
    active: "eq.true",
    revision: "eq." + revision,
  });
  return member ?? null;
}
export async function isStaffAuthenticated() {
  return Boolean(await currentStaff());
}
export async function requireStaff(permission?: Permission | "owner") {
  const me = await currentStaff();
  if (!me) throw Response.json({ ok: false, error: "请重新登录" }, { status: 401 });
  if (permission && me.id !== "owner" && (permission === "owner" || !me.permissions.includes(permission)))
    throw Response.json({ ok: false, error: "此账号没有操作权限" }, { status: 403 });
  return me;
}

// Existing records without an assignment remain accessible to the owner only.
export async function checkAssignment(me: Member, id: string) {
  if (me.id === "owner") return;
  const [row] = await sbSelect<{ staff_ids: string[] }>("grooming_sessions", {
    select: "staff_ids",
    id: "eq." + id,
  });
  if (!row?.staff_ids?.includes(me.id))
    throw Response.json({ ok: false, error: "请店主先将此服务分配给您" }, { status: 403 });
}
export async function visitAccess(id: string, permission?: Permission) {
  const me = await requireStaff(permission);
  await checkAssignment(me, id);
  return me;
}
