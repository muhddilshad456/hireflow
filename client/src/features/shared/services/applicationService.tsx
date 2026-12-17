import { APPLICATION_ACTIONS } from "../../../constents/actions/applicationActions";
import { APPLICATION_BASE_ROUTE } from "../../../constents/routes/apiRoutes";
import api from "../../../services/api";

export const getMyApplication = (applicationId: string) => {
  return api
    .get(
      `/${APPLICATION_BASE_ROUTE}/${APPLICATION_ACTIONS.GET_MY_APPLICATIONS}/${applicationId}`,
    )
    .then((res) => res.data);
};

export const getApplicationResumeUrl = (applicationId: string) => {
  return api
    .get(`/${APPLICATION_BASE_ROUTE}/applications/${applicationId}/resume`)
    .then((res) => res.data);
};

export const getAssessmentResponseFileUrl = async (
  applicationId: string,
  jobStageId: string,
): Promise<{ data: { url: string } }> => {
  const res = await api.get(
    `/${APPLICATION_BASE_ROUTE}/${applicationId}/stage/${jobStageId}/assessment-response/file`,
  );
  return res.data;
};

export const getVerificationDocumentUrl = async (
  applicationStageId: string,
  documentId: string,
) => {
  const res = await api.get(
    `/${APPLICATION_BASE_ROUTE}/${applicationStageId}/verification-documents/file`,
    { params: { id: documentId } },
  );
  return res.data;
};

export const getOfferLetterUrl = async (applicationStageId: string) => {
  const res = await api.get(
    `/${APPLICATION_BASE_ROUTE}/${applicationStageId}/offer-letter/file`,
  );
  return res.data;
};
