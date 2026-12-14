import { ADMIN_BASE_ROUTE } from "../../../../constents/routes/apiRoutes";
import api from "../../../../services/api";

export const getAllTransactions = async (params: {
  page: number;
  limit: number;
  status?: string;
  startDate?: string;
  endDate?: string;
}) => {
  return api
    .get(`${ADMIN_BASE_ROUTE}/transactions`, { params })
    .then((res) => res.data);
};
