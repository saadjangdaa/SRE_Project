const TZ = "Asia/Karachi";
export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
export const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const fmtPKR = (n: number) => `PKR ${Number(n).toLocaleString("en-PK")}`;
export const todayPKT = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800", accepted: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800", cancelled: "bg-slate-200 text-slate-700",
  expired: "bg-slate-200 text-slate-700", completed: "bg-teal-100 text-teal-800", no_show: "bg-orange-100 text-orange-800",
};
