import { checkAdminPassword, createStaffSessionCookie } from "@/lib/grooming/auth";
import { fail, ok, readJson } from "@/lib/grooming/api-helpers";

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    if (!checkAdminPassword(body.password)) {
      return fail(new Error("Password is incorrect or GROOMING_ADMIN_PASSWORD is not configured"), 401);
    }
    await createStaffSessionCookie();
    return ok({ authenticated: true });
  } catch (error) {
    return fail(error);
  }
}
