import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField } from "@/lib/grooming/api-helpers";
import { deleteDogProfile, getDog } from "@/lib/grooming/repository";

export async function DELETE(req: Request, { params }: { params: Promise<{ dogId: string }> }) {
  try {
    await requireStaff();
    const { dogId } = await params;
    const body = await readJson(req);
    const confirmName = stringField(body, "confirmName");
    const dog = await getDog(dogId);

    if (confirmName !== dog.name) {
      throw new Error(`请输入狗狗名字 ${dog.name} 来确认删除`);
    }

    const result = await deleteDogProfile(dogId);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
