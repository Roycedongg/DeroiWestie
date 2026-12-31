import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok } from "@/lib/grooming/api-helpers";
import { getCustomer, getSessionById } from "@/lib/grooming/repository";
import { squareReceipts } from "@/lib/grooming/square";
import { localDay } from "@/lib/grooming/workspace";
export async function GET(req: Request) {
  try {
    await requireStaff("owner");
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("请选择美容记录");
    const session = await getSessionById(id, true);
    const customer = await getCustomer(session.customer_id);
    const day = localDay(session.appointment_at || session.created_at);
    const key = customer.square_customer_id;
    return ok({ day, linked: !!key, receipts: key ? await squareReceipts(key, day) : [] });
  } catch (e) {
    return fail(e);
  }
}
