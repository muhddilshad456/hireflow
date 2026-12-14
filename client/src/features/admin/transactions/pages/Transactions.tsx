import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { FilterDropdown } from "../../shared/components/Filter";
import { Pagination } from "../../shared/components/Pagination";
import { RefreshButton } from "../../../shared/components/RefreshButton";
import { getAllTransactions } from "../services/transactionsServices";

type StatusFilterType = "All" | "Success" | "Failed";

interface TransactionItem {
  _id: string;
  companyId: { _id: string; companyName: string } | null;
  amount: number;
  currency: string;
  status: "SUCCESS" | "FAILED" | "CANCELLED";
  type: "INITIAL" | "RENEWAL";
  createdAt: string;
}

const limit = 10;

const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export function TransactionManagement() {
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState<StatusFilterType>("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleResetFilters = () => {
    setFilter("All");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const fetchTransactions = async () => {
    try {
      setRefreshing(true);
      setLoading(true);
      const res = await getAllTransactions({
        page,
        limit,
        status: filter === "All" ? undefined : filter.toUpperCase(),
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      console.log("result of transactions : ", res);
      setTransactions(res.data.transactions);
      setTotalPages(res.data.totalPages);
    } catch (error: any) {
      console.error(error?.data?.message);
      setTransactions([]);
      toast.error("Could not load transactions");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [page, filter, startDate, endDate]);

  const dateInputClass =
    "w-full min-w-0 px-3 py-[7px] text-[13px] bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all text-gray-500";

  return (
    <div className="space-y-5">
      {/* Header */}
      <h1 className="text-xl md:text-2xl font-bold text-violet-600 tracking-tight">
        Transaction History
      </h1>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="date"
            aria-label="From date"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className={dateInputClass}
          />
          <span className="text-[13px] text-gray-400">to</span>
          <input
            type="date"
            aria-label="To date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className={dateInputClass}
          />
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleResetFilters}
            className="px-3 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap"
          >
            Reset Filters
          </button>

          <FilterDropdown<StatusFilterType>
            value={filter}
            options={["All", "Success", "Failed"]}
            onChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
          />

          <RefreshButton onRefresh={fetchTransactions} loading={refreshing} />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] min-w-[560px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                {["Company", "Amount", "Type", "Date", "Status"].map((h) => (
                  <th
                    key={h}
                    className="text-left px-4 md:px-6 py-3.5 text-[11px] md:text-[12px] font-semibold text-gray-500"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-gray-400">
                    Loading...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-gray-400">
                    No transactions found
                  </td>
                </tr>
              ) : (
                transactions.map((t, i) => (
                  <tr
                    key={t._id}
                    className={`hover:bg-violet-50/20 transition-colors ${
                      i < transactions.length - 1
                        ? "border-b border-gray-100"
                        : ""
                    }`}
                  >
                    <td className="px-4 md:px-6 py-4 font-semibold text-gray-800 whitespace-nowrap">
                      {t.companyId?.companyName ?? "-"}
                    </td>

                    <td className="px-4 md:px-6 py-4 text-gray-500 text-[12px] md:text-[13px] whitespace-nowrap">
                      {formatAmount(t.amount, t.currency)}
                    </td>

                    <td className="px-4 md:px-6 py-4 text-gray-500 text-[12px] md:text-[13px]">
                      {t.type === "INITIAL" ? "Initial" : "Renewal"}
                    </td>

                    <td className="px-4 md:px-6 py-4 text-gray-500 text-[12px] md:text-[13px] whitespace-nowrap">
                      {formatDate(t.createdAt)}
                    </td>

                    <td className="px-4 md:px-6 py-4">
                      <span
                        className={`inline-flex items-center justify-center px-4 py-1.5 rounded-lg text-[11px] font-semibold min-w-[80px] shadow-sm ${
                          t.status === "SUCCESS"
                            ? "bg-green-500 text-white"
                            : "bg-red-500 text-white"
                        }`}
                      >
                        {t.status === "SUCCESS" ? "Success" : "Failed"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer */}
      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
      />
    </div>
  );
}
