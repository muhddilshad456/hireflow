import { COMPANY_BASE_ROUTE } from "../../../constents/routes/apiRoutes";
import api from "../../../services/api";

export const getCompanyDocumentApi = async (companyId: string) => {
  const res = await api.get(`/${COMPANY_BASE_ROUTE}/${companyId}/document`);
  return res.data.data.url as string;
};

export const getVerificationDocumentApi = async (verificationId: string) => {
  const res = await api.get(
    `/${COMPANY_BASE_ROUTE}/verify-request/${verificationId}/document`,
  );
  return res.data.data.url as string;
};
