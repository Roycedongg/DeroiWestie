import type { GroomingStatus } from "@/lib/grooming/types";

export const STATUS_OPTIONS: Array<{ value: GroomingStatus; label: string }> = [
  { value: "scheduled", label: "已预约" },
  { value: "checked_in", label: "已到店" },
  { value: "in_progress", label: "美容进行中" },
  { value: "ready", label: "可以接回" },
  { value: "completed", label: "美容完成" },
  { value: "cancelled", label: "已取消" },
];

export const PHOTO_CATEGORIES = [
  { value: "before", label: "洗前" },
  { value: "ears", label: "耳朵" },
  { value: "nails", label: "指甲" },
  { value: "paw_pads", label: "脚底" },
  { value: "skin", label: "皮肤" },
  { value: "matting", label: "毛结" },
  { value: "after", label: "造型完成" },
  { value: "other", label: "其他" },
];

export function statusLabel(status: string) {
  return STATUS_OPTIONS.find((item) => item.value === status)?.label || status;
}

export function categoryLabel(category: string) {
  return PHOTO_CATEGORIES.find((item) => item.value === category)?.label || category;
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  return new Date(value).toLocaleString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const inputClass =
  "mt-2 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm text-ink-900 outline-none ring-brand-200 focus:ring-2";

export const buttonClass =
  "inline-flex items-center justify-center rounded-2xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-300";

export const outlineButtonClass =
  "inline-flex items-center justify-center rounded-2xl border border-brand-200 bg-white px-5 py-3 text-sm font-semibold text-brand-800 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-stone-400";
