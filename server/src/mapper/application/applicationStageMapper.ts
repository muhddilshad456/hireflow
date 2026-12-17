import { AddAssessmentResponseDto } from "../../dtos/v1/application/assessment-responce-dto";
import { IStoredFile } from "../../models/job-application/job.application.stage.model";

export class ApplicationStageMapper {
  static toAssessmentResponseEntity(
    dto: AddAssessmentResponseDto,
    attachment?: IStoredFile,
  ) {
    return {
      assessmentResponseText: dto.text,
      ...(attachment && { assessmentResponseAttachment: attachment }),
      assessmentSubmittedAt: new Date(),
    };
  }
}
