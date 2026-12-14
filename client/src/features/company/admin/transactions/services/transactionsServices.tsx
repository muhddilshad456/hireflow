import { COMPANY_BASE_ROUTE } from "../../../../../constents/routes/apiRoutes";
import api from "../../../../../services/api";

export const getCompanyTransactionsApi = async (params: {
  page: number;
  limit: number;
  status?: string;
  startDate?: string;
  endDate?: string;
}) => {
  return api
    .get(`${COMPANY_BASE_ROUTE}/transactions`, { params })
    .then((res) => res.data);
};
