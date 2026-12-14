import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";
import { RefreshButton } from "../../../../shared/components/RefreshButton";
import { getCompanyTransactionsApi } from "../services/transactionsServices";

type StatusFilter = "" | "SUCCESS" | "FAILED";

interface Transaction {
  _id: string;
  amount: number;
  currency: string;
  status: "SUCCESS" | "FAILED" | "CANCELLED";
  type: "INITIAL" | "RENEWAL";
  failureReason?: string;
  createdAt: string;
}

const ITEMS_PER_PAGE = 10;

const STATUS_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: "All", value: "" },
  { label: "Success", value: "SUCCESS" },
  { label: "Failed", value: "FAILED" },
];

const formatAmount = (t: Transaction) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: t.currency.toUpperCase(),
  }).format(t.amount / 100);

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const planLabel = (t: Transaction) =>
  t.type === "RENEWAL" ? "Plan renewal" : "New subscription";

function StatusBadge({ status }: { status: Transaction["status"] }) {
  const success = status === "SUCCESS";
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
        success ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
      }`}
    >
      {success ? "Success" : "Failed"}
    </span>
  );
}

export function CompanyTransactions() {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [status, setStatus] = useState<StatusFilter>("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleResetFilters = () => {
    setStatus("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  useEffect(() => {
    let ignore = false;

    const fetchTransactions = async () => {
      setLoading(true);
      try {
        const res = await getCompanyTransactionsApi({
          page,
          limit: ITEMS_PER_PAGE,
          status: status || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });
        if (ignore) return;
        setTransactions(res?.data?.transactions ?? []);
        setTotalPages(res?.data?.totalPages || 1);
      } catch (error: any) {
        if (ignore) return;
        setTransactions([]);
        toast.error(
          error?.response?.data?.message || "Failed to fetch transactions.",
        );
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchTransactions();
    return () => {
      ignore = true;
    };
  }, [page, status, startDate, endDate, refreshKey]);

  const dateClass =
    "w-full min-w-0 border border-slate-200 rounded-full px-4 py-2 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-400";
  const pageButtonClass =
    "px-4 py-2 rounded-full text-sm font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors";

  const emptyMessage = loading
    ? "Loading..."
    : transactions.length === 0
      ? "No transactions found."
      : "";

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/company/admin/profile")}
            aria-label="Back to profile"
            className="w-9 h-9 flex items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">
            Payment history
          </h1>
        </div>
        <RefreshButton
          onRefresh={() => setRefreshKey((k) => k + 1)}
          loading={loading}
          variant="emerald"
        />
      </div>

      <div className="bg-white rounded-2xl overflow-hidden border border-[#e8e8e4]">
        {/* Filters */}
        <div className="flex flex-col gap-3 p-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex self-start rounded-full bg-[#e8e8e4] p-1">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                onClick={() => {
                  setStatus(opt.value);
                  setPage(1);
                }}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                  status === opt.value
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="date"
              aria-label="From date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className={dateClass}
            />
            <span className="hidden sm:block text-sm text-slate-400">to</span>
            <input
              type="date"
              aria-label="To date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className={dateClass}
            />
            <button
              onClick={handleResetFilters}
              className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors whitespace-nowrap"
            >
              Reset Filters
            </button>
          </div>
        </div>

        {emptyMessage ? (
          <p className="border-t border-[#e8e8e4] py-10 text-center text-sm text-slate-400">
            {emptyMessage}
          </p>
        ) : (
          <>
            {/* Mobile: cards */}
            <ul className="sm:hidden border-t border-[#e8e8e4] divide-y divide-[#f0f0eb]">
              {transactions.map((t) => (
                <li key={t._id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-800">
                      {formatAmount(t)}
                    </span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-sm text-slate-500">
                    {planLabel(t)}, {formatDate(t.createdAt)}
                  </p>
                  {t.status === "FAILED" && t.failureReason && (
                    <p className="text-xs text-rose-500">{t.failureReason}</p>
                  )}
                </li>
              ))}
            </ul>

            {/* Tablet and desktop: table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-[#e8e8e4]">
                    {["Date", "Description", "Amount", "Status"].map((h) => (
                      <th
                        key={h}
                        className="text-left px-6 py-3 text-xs font-semibold text-[#888884]"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0eb]">
                  {transactions.map((t) => (
                    <tr key={t._id}>
                      <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                        {formatDate(t.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-medium text-slate-800">
                          {planLabel(t)}
                        </p>
                        {t.status === "FAILED" && t.failureReason && (
                          <p className="text-xs text-rose-500">
                            {t.failureReason}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-800 whitespace-nowrap">
                        {formatAmount(t)}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={t.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-center gap-3 border-t border-[#f0f0eb] px-4 py-4">
          <button
            className={pageButtonClass}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">
            Page {page} of {totalPages}
          </span>
          <button
            className={pageButtonClass}
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
