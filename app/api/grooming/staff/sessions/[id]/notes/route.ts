import { fail, ok, readJson } from "@/lib/grooming/api-helpers";
import { visitAccess } from "@/lib/grooming/auth";
import { updateStaffNotes } from "@/lib/grooming/repository";

function noteEdit(input: unknown) {
  if (input === undefined) return;
  if (
    !input ||
    typeof input !== "object" ||
    !("original" in input) ||
    typeof input.original !== "string" ||
    !("value" in input) ||
    typeof input.value !== "string"
  )
    throw new Error("备注格式有误");
  return { original: input.original, value: input.value.trim() };
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await visitAccess(id, "visits");
    const body = await readJson(req);
    const request = noteEdit(body?.request);
    const habits = noteEdit(body?.habits);
    if (!request && !habits) throw new Error("请填写需要保存的备注");
    await updateStaffNotes(id, { request, habits });
    return ok();
  } catch (error) {
    return fail(error);
  }
}
