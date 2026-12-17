import mongoose from "mongoose";
import { VerificationStatus } from "../../../constants/companyStatus";
import { VerifyReqDto } from "../../../dtos/v1/company/admin/request-dtos/verifyReqDto";
import { IStoredFile } from "../../../models/job-application/job.application.stage.model";

export class CompanyVerificationMapper {
  static toVerificationEntity(
    dto: VerifyReqDto,
    userId: string,
    documentFile: IStoredFile,
    profilePictureUrl: string | null,
  ) {
    return {
      adminId: new mongoose.Types.ObjectId(userId),
      companyName: dto.companyName,
      regNumber: dto.regNumber,
      email: dto.email,
      phone: dto.phone,
      website: dto.website,
      description: dto.description,
      address: dto.address,
      country: dto.country,
      state: dto.state,
      city: dto.city,
      zip: dto.zip,
      documentFile,
      profilePicture: profilePictureUrl,
      companyId: null,
      verificationType: dto.verificationType,
      status: VerificationStatus.PENDING,
    };
  }
}
