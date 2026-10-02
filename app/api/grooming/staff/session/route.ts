import { isStaffAuthenticated } from "@/lib/grooming/auth";
import { getGroomingSetupState } from "@/lib/grooming/config";
import { ok } from "@/lib/grooming/api-helpers";

export async function GET() {
  return ok({
    authenticated: await isStaffAuthenticated(),
    setup: getGroomingSetupState(),
  });
}
