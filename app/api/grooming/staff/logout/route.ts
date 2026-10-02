import { clearStaffSessionCookie } from "@/lib/grooming/auth";
import { fail, ok } from "@/lib/grooming/api-helpers";

export async function POST() {
  try {
    await clearStaffSessionCookie();
    return ok({ authenticated: false });
  } catch (error) {
    return fail(error);
  }
}
