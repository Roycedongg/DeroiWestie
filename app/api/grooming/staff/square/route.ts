import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok, readJson, stringField } from "@/lib/grooming/api-helpers";
import { getCustomer, linkSquareOwner, listDogProfileSummaries } from "@/lib/grooming/repository";
import {
  customerSearch,
  retrieveSquareCustomer,
  squareCustomerName,
  updateSquareName,
} from "@/lib/grooming/square";
export async function POST(req: Request) {
  try {
    await requireStaff("owner");
    const b = await readJson(req),
      q = stringField(b, "q");
    if (q) {
      const rows = await customerSearch(q);
      return ok({
        rows: rows.map((c) => ({
          id: c.id,
          name: squareCustomerName(c),
          phone: c.phone_number?.slice(-4),
          email: c.email_address?.replace(/^(.).+@/, "$1***@"),
        })),
      });
    }
    const customer = await getCustomer(stringField(b, "customer"));
    const square = customer.square_customer_id || stringField(b, "square");
    if (!/^[a-zA-Z0-9_-]+$/.test(square)) throw Error("请先关联 Square");
    const c = await retrieveSquareCustomer(square);
    if (!c || c.id !== square) throw Error("未找到 Square 客人");
    if (!customer.square_customer_id) {
      await linkSquareOwner(customer, square);
      return ok({ linked: true });
    }
    const dogs = (await listDogProfileSummaries()).filter((d) => d.customer.id === customer.id);
    const names = Array.from(new Set(dogs.map((d) => d.dog.name)));
    const family = (c.family_name || "")
      .replace(/\s*\(([^()]*)\)$/, (m, s: string) =>
        s.split(/[,，]/).every((n) => names.includes(n.trim())) ? "" : m,
      )
      .trim();
    const next = [family, "(" + names.join(", ") + ")"].filter(Boolean).join(" ");
    const before = squareCustomerName(c),
      after = [c.given_name, next].filter(Boolean).join(" ");
    if (b.confirm) {
      if (
        b.confirm !== after ||
        b.before !== before ||
        c.version == null ||
        !names.length ||
        (!c.given_name && !family)
      )
        throw Error("客人资料已变动或姓名不完整，请刷新核对");
      await updateSquareName(square, next, c.version);
    }
    return ok({ before, after });
  } catch (e) {
    return fail(e);
  }
}
