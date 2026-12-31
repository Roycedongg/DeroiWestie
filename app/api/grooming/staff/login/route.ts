import { authenticate, createStaffSessionCookie } from "@/lib/grooming/auth";
import { fail, ok, readJson } from "@/lib/grooming/api-helpers";

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const member = await authenticate(
      String(body.login || "")
        .trim()
        .toLowerCase(),
      body.password,
    );
    if (!member) {
      return fail(new Error("账号或密码有误"), 401);
    }
    await createStaffSessionCookie(member);
    return ok({ authenticated: true });
  } catch (error) {
    return fail(error);
  }
}
