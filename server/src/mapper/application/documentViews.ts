import { IStoredFile } from "../../models/job-application/job.application.stage.model";

export interface VerificationDocumentView {
  id: string;
  name: string;
}

export const toDocumentViews = (s: {
  verificationDocuments?: IStoredFile[];
  documents?: string[];
}): VerificationDocumentView[] => [
  ...(s.verificationDocuments ?? []).map((d) => ({
    id: d.publicId,
    name: d.name,
  })),
  ...(s.documents ?? []).map((url) => ({
    id: url, // legacy public file: the id is the url itself
    name: decodeURIComponent(url.split("/").pop() ?? "document"),
  })),
];

export const withDocumentViews = <
  T extends { verificationDocuments?: IStoredFile[]; documents?: string[] },
>(
  stage: T,
) => {
  const { verificationDocuments: _omit, ...rest } = stage;
  return { ...rest, documents: toDocumentViews(stage) };
};

export const withOfferLetterView = <
  T extends { offerLetter?: IStoredFile; offerLetterUrl?: string },
>(
  stage: T,
) => {
  const { offerLetter, offerLetterUrl, ...rest } = stage;
  return {
    ...rest,
    offerLetter:
      offerLetter || offerLetterUrl
        ? { name: offerLetter?.name ?? "Offer letter" }
        : null,
  };
};
