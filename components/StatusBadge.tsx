import { STATUS_STYLE } from "@/lib/format";
export default function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? ""}`}>{status.replace("_", " ")}</span>;
}
