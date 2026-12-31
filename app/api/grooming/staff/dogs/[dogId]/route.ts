import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField, optionalStringField } from "@/lib/grooming/api-helpers";
import { deleteDogProfile, getDog, updateDogProfile } from "@/lib/grooming/repository";

export async function PATCH(req: Request, { params }: { params: Promise<{ dogId: string }> }) {
  try {
    await requireStaff("profiles");
    const { dogId } = await params;
    const body = await readJson(req);
    const customerName = stringField(body, "customerName");
    const dogName = stringField(body, "dogName");
    if (!customerName || !dogName) throw new Error("主人姓名和狗狗名字不能为空");
    const optional = (key: string) => {
      if (!(key in body)) return undefined;
      if (body[key] !== null && typeof body[key] !== "string") throw new Error("资料格式不正确");
      return optionalStringField(body, key);
    };
    const customerEmail = optional("customerEmail");
    if (customerEmail && !/^[^\s@]+@[^\s@]+$/.test(customerEmail)) throw new Error("请检查邮箱格式");
    return ok(
      await updateDogProfile({
        dogId,
        customerName,
        dogName,
        customerPhone: optional("customerPhone"),
        customerEmail,
        customerNotes: optional("customerNotes"),
        dogBreed: optional("dogBreed"),
        dogAge: optional("dogAge"),
        dogNotes: optional("dogNotes"),
      }),
    );
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ dogId: string }> }) {
  try {
    await requireStaff("owner");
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
