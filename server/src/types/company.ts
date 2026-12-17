import { Document, Types } from "mongoose";
import { ICompanyVerification } from "../models/company/company.verification.model";

export type CompanyVerificationView = Omit<
  ICompanyVerification,
  keyof Document | "document" | "documentFile"
> & {
  _id: Types.ObjectId; // keyof Document removes _id, so it is added back explicitly
  document: { name: string } | null;
};

export const toVerificationView = (
  v: ICompanyVerification,
): CompanyVerificationView => {
  const plain = (
    typeof v.toObject === "function" ? v.toObject() : v
  ) as ICompanyVerification;

  const { document, documentFile, ...rest } = plain;

  return {
    ...(rest as Omit<
      ICompanyVerification,
      keyof Document | "document" | "documentFile"
    >),
    _id: plain._id,
    document:
      documentFile || document
        ? {
            name:
              documentFile?.name ?? document?.split("/").pop() ?? "Document",
          }
        : null,
  };
};
