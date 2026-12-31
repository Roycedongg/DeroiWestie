import { handleCallback } from "@vercel/queue";
import { dispatch } from "@/lib/grooming/delivery";
export const POST = handleCallback<{ id: string }>(async ({ id }) => {
  if (/^[a-f0-9-]{36}$/.test(id)) await dispatch(id);
});
