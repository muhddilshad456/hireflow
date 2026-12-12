import { RefreshCw } from "lucide-react";

interface RefreshButtonProps {
  onRefresh: () => void;
  loading?: boolean;
  variant?: "violet" | "emerald";
}

export function RefreshButton({
  onRefresh,
  loading = false,
  variant = "violet",
}: RefreshButtonProps) {
  const styles = {
    violet: "text-violet-600 bg-violet-50 hover:bg-violet-100",
    emerald: "text-emerald-600 bg-emerald-50 hover:bg-emerald-100",
  };

  return (
    <button
      onClick={onRefresh}
      disabled={loading}
      className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]}`}
    >
      <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
      Refresh
    </button>
  );
}
