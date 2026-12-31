import { published, reportBytes } from "@/lib/grooming/delivery";
import { visitAccess } from "@/lib/grooming/auth";
import { getPublicSessionBundle } from "@/lib/grooming/repository";
import { groomingReport } from "@/lib/grooming/report";

export const runtime = "nodejs";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const bundle = await getPublicSessionBundle(token, { completedOnly: true }).catch(() => null);
  if (!bundle || bundle.session.status !== "completed") {
    return new Response("报告暂不可用，请确认美容已完成且分享链接有效。", { status: 404, headers });
  }
  try {
    const preview = new URL(request.url).searchParams.get("preview") === "1";
    if (preview) await visitAccess(bundle.session.id, "reports");
    const version = preview ? null : await published(bundle.session.id);
    if (!preview && !version) return new Response(null, { status: 404, headers });
    const pdf = version ? await reportBytes(version.path) : await groomingReport(bundle);
    const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";
    const name = encodeURIComponent(`DeRoi-${bundle.dog.name}-美容报告.pdf`);
    return new Response(pdf, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="DeRoi-Grooming.pdf"; filename*=UTF-8''${name}`,
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;
    return new Response("暂时无法生成美容报告，请稍后重试。", { status: 503, headers });
  }
}
