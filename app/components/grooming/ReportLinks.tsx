import { Download, FileText } from "lucide-react";

export default function ReportLinks({ token, staff = false }: { token: string; staff?: boolean }) {
  const url = "/api/grooming/live/" + encodeURIComponent(token) + "/report" + (staff ? "?preview=1" : "");
  const button =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold";
  return (
    <>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={staff ? "staff-button" : button + " bg-white text-brand-900"}
      >
        <FileText size={16} />
        {staff ? "预览客人 PDF" : "查看美容报告"}
      </a>
      <a
        href={url + (staff ? "&" : "?") + "download=1"}
        download
        className={staff ? "staff-button-secondary" : button + " border border-white/60 text-white"}
      >
        <Download size={16} />
        下载 PDF
      </a>
    </>
  );
}
