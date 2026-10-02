import { fail, ok } from "@/lib/grooming/api-helpers";
import { getPublicSessionBundle } from "@/lib/grooming/repository";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const bundle = await getPublicSessionBundle(token);
    return ok(bundle);
  } catch (error) {
    return fail(error, 404);
  }
}
