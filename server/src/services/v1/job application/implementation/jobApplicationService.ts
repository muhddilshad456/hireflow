import { injectable, inject } from "inversify";
import { TYPES } from "../../../../dependency-injection/types";
import { IJobRepository } from "../../../../repositories/job/interface/IJobRepository";
import { VALIDATION_MESSAGES } from "../../../../constants/messages/validation";
import { Logger } from "pino";
import { UnauthorizedError } from "../../../../errors/unauthorized.error";
import {
  IJobApplicationRepository,
  AggregateFacetResult,
} from "../../../../repositories/job-application/interface/IJobApplicationRepository";
import mongoose, { PipelineStage, QueryFilter, Types } from "mongoose";
import { IJobStageRepository } from "../../../../repositories/job/interface/IJobStageRepository";
import { IJobApplicationStageRepository } from "../../../../repositories/job-application/interface/IJobApplicationStageRepository";
import { IJobApplicationService } from "../interface/IJobApplicationService";
import {
  ApplicationStageDetailsResult,
  GetMyApplicationsFilters,
  MyApplicationDetailsResult,
  UpdateApplicationStageResult,
  MyApplicationItem,
  MyApplicationsResponse,
  VerificationDocumentView,
} from "../../../../interfaces/application/application";
import { BadRequestError } from "../../../../errors/bad-request.error";
import { NotFoundError } from "../../../../errors/not-found.error";
import { APPLICATION_MESSAGES } from "../../../../constants/messages/application/application";
import { ConflictError } from "../../../../errors/conflict.error";
import { ForbiddenError } from "../../../../errors/forbidden.error";
import { JobStageName } from "../../../../models/job/job.stage.model";
import { JOB_MESSAGES } from "../../../../constants/messages/jobs";
import {
  IJobApplicationStage,
  IStoredFile,
} from "../../../../models/job-application/job.application.stage.model";
import { IJobStage } from "../../../../models/job/job.stage.model";
import { IJobApplication } from "../../../../models/job-application/job.application.model";
import { ICloudinaryService } from "../../../cloudinary/interface/ICloudinaryService";
import { InternalServerError } from "../../../../errors/internal-server.error";
import { UPLOAD_MESSAGES } from "../../../../constants/messages/upload";
import { AddAssessmentResponseDto } from "../../../../dtos/v1/application/assessment-responce-dto";
import { ApplicationStageMapper } from "../../../../mapper/application/applicationStageMapper";
import { DOCUMENT_VERIFICATION_MESSAGES } from "../../../../constants/messages/docVer";
import { CLOUDINARY_MESSAGES } from "../../../../constants/messages/cloudinary";
import { INotificationService } from "../../notification/interface/INotificationService";
import { formatStageName } from "../../../../constants/notification/notification";
import { CreateNotificationData } from "../../../../interfaces/notification/notification";
import { IUserRepository } from "../../../../repositories/user/interfaces/IUserRepository";
import { USER_MESSAGES } from "../../../../constants/messages/user";
import { emitApplicationUpdated } from "../../../../socket/application/applicationrealtime";
import { ApplicationUpdatedPayload } from "../../../../constants/application/application";
import { PROFILE_MESSAGES } from "../../../../constants/messages/profile";
import { IInterviewRepository } from "../../../../repositories/interview/interface/IInterviewRepository";
import { UploadedAsset } from "../../../../types/cloudinary";
import {
  withDocumentViews,
  withOfferLetterView,
} from "../../../../mapper/application/documentViews";

type PendingRealtime = {
  userIds: string[];
  payload: ApplicationUpdatedPayload;
};

@injectable()
export class JobApplicationService implements IJobApplicationService {
  constructor(
    @inject(TYPES.JobRepository) private _jobRepository: IJobRepository,
    @inject(TYPES.JobApplicationRepository)
    private _jobApplicationRepository: IJobApplicationRepository,
    @inject(TYPES.JobStageRepository)
    private _jobStageRepository: IJobStageRepository,
    @inject(TYPES.JobApplicationStageRepository)
    private _jobApplicationStageRepository: IJobApplicationStageRepository,
    @inject(TYPES.InterviewRepository)
    private _interviewRepository: IInterviewRepository,
    @inject(TYPES.NotificationService)
    private _notificationService: INotificationService,
    @inject(TYPES.UserRepository)
    private _userRepository: IUserRepository,
    @inject(TYPES.Logger) private _logger: Logger,
    @inject(TYPES.CloudinaryService)
    private _cloudinaryService: ICloudinaryService,
  ) {}
  //* helper
  private async canViewApplicationResume(
    requesterId: string,
    application: IJobApplication,
  ): Promise<boolean> {
    // 1. the candidate who applied
    if (application.userId.toString() === requesterId) return true;

    // 2. the recruiter who owns the job (replace with your real recruiter check)
    const job = await this._jobRepository.findById(
      application.jobId.toString(),
    );
    if (job && job.createdBy.toString() === requesterId) return true;

    // 3. an interviewer assigned to this application's interview stage
    //    PLACEHOLDER: the repository and field names below are guesses
    const assigned = await this._interviewRepository.findOne({
      jobApplicationId: application._id,
      interviewerId: new mongoose.Types.ObjectId(requesterId),
    });
    return !!assigned;
  }
  //* get my applications
  async getMyApplications(
    filters: GetMyApplicationsFilters,
    userId: string,
  ): Promise<MyApplicationsResponse> {
    if (!userId) {
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    const { search, page, limit } = filters;

    const safePage = Math.max(1, page);
    const safeLimit = Math.max(1, Math.min(limit, 50));
    const skip = (safePage - 1) * safeLimit;

    const matchStage: QueryFilter<IJobApplication> = {
      userId: new mongoose.Types.ObjectId(userId),
    };

    const pipeline: PipelineStage[] = [
      { $match: matchStage },

      {
        $lookup: {
          from: "jobs",
          localField: "jobId",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },
    ];

    if (search && search.trim()) {
      pipeline.push({
        $match: {
          "job.title": { $regex: search.trim(), $options: "i" },
        },
      });
    }

    pipeline.push(
      { $sort: { appliedAt: -1 } },
      {
        $facet: {
          data: [
            { $skip: skip },
            { $limit: safeLimit },
            {
              $project: {
                _id: 1,
                status: 1,
                appliedAt: 1,
                resumeUrl: 1,
                coverLetter: 1,
                currentStageId: 1,
                offerDetails: 1,
                "job._id": 1,
                "job.title": 1,
                "job.company": 1,
                "job.location": 1,
                "job.jobType": 1,
                "job.status": 1,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    );

    const result =
      await this._jobApplicationRepository.getMyApplicationsAggregate<
        AggregateFacetResult<MyApplicationItem>
      >(pipeline);

    const data = result[0]?.data ?? [];
    const total = result[0]?.totalCount[0]?.count ?? 0;

    return {
      applications: data as MyApplicationItem[],
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
  //* get my application
  async getMyApplicationDetails(
    applicationId: string,
    userId: string,
  ): Promise<MyApplicationDetailsResult> {
    if (!userId) {
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    if (!applicationId || !mongoose.Types.ObjectId.isValid(applicationId)) {
      throw new BadRequestError(VALIDATION_MESSAGES.ID_REQUIRED);
    }

    const pipeline: PipelineStage[] = [
      {
        $match: {
          _id: new mongoose.Types.ObjectId(applicationId),
          userId: new mongoose.Types.ObjectId(userId),
        },
      },

      {
        $lookup: {
          from: "jobs",
          localField: "jobId",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },

      {
        $lookup: {
          from: "jobstages",
          let: { jobId: "$jobId", applicationId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$jobId", "$$jobId"] },
                    { $eq: ["$isActive", true] },
                  ],
                },
              },
            },
            { $sort: { order: 1 } },

            {
              $lookup: {
                from: "jobapplicationstages",
                let: { jobStageId: "$_id", applicationId: "$$applicationId" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          { $eq: ["$jobStageId", "$$jobStageId"] },
                          { $eq: ["$applicationId", "$$applicationId"] },
                        ],
                      },
                    },
                  },
                  { $limit: 1 },
                ],
                as: "applicationStage",
              },
            },
            {
              $addFields: {
                applicationStage: { $arrayElemAt: ["$applicationStage", 0] },
              },
            },

            // ---- NEW: interview details for this stage, if one exists ----
            {
              $lookup: {
                from: "interviews",
                let: { jobStageId: "$_id", applicationId: "$$applicationId" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          { $eq: ["$jobStageId", "$$jobStageId"] },
                          { $eq: ["$jobApplicationId", "$$applicationId"] },
                        ],
                      },
                    },
                  },
                  { $limit: 1 },

                  // interviewer basic info
                  {
                    $lookup: {
                      from: "users",
                      localField: "interviewerId",
                      foreignField: "_id",
                      as: "interviewer",
                    },
                  },
                  {
                    $unwind: {
                      path: "$interviewer",
                      preserveNullAndEmptyArrays: true,
                    },
                  },

                  // recruiter basic info
                  {
                    $lookup: {
                      from: "users",
                      localField: "recruiterId",
                      foreignField: "_id",
                      as: "recruiter",
                    },
                  },
                  {
                    $unwind: {
                      path: "$recruiter",
                      preserveNullAndEmptyArrays: true,
                    },
                  },

                  {
                    $project: {
                      _id: 1,
                      scheduledAt: 1,
                      duration: 1,
                      status: 1,
                      feedback: 1,
                      feedbackSubmittedAt: 1,
                      interviewer: {
                        _id: "$interviewer._id",
                        name: "$interviewer.name",
                        email: "$interviewer.email",
                      },
                      recruiter: {
                        _id: "$recruiter._id",
                        name: "$recruiter.name",
                        email: "$recruiter.email",
                      },
                    },
                  },
                ],
                as: "interview",
              },
            },
            {
              $addFields: {
                interview: {
                  $ifNull: [{ $arrayElemAt: ["$interview", 0] }, null],
                },
              },
            },
            // ---- end interview lookup ----

            {
              $project: {
                _id: 1,
                name: 1,
                order: 1,
                isMandatory: 1,
                status: {
                  $ifNull: ["$applicationStage.status", "PENDING"],
                },
                feedback: "$applicationStage.feedback",
                startedAt: "$applicationStage.startedAt",
                completedAt: "$applicationStage.completedAt",
                applicationStageId: "$applicationStage._id",
                interview: 1,
              },
            },
          ],
          as: "stages",
        },
      },

      {
        $project: {
          _id: 1,
          applicationNumber: 1,
          status: 1,
          appliedAt: 1,
          resumeUrl: 1,
          coverLetter: 1,
          currentStageId: 1,
          offerDetails: 1,
          stages: 1,
          job: 1,
        },
      },

      { $limit: 1 },
    ];

    const result =
      await this._jobApplicationRepository.getMyApplicationsAggregate<MyApplicationDetailsResult>(
        pipeline,
      );

    const application = result?.[0];

    if (!application) {
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    return application;
  }
  //* helper (stage move)
  private async moveApplicationToNextStage(
    applicationId: string,
    feedback?: string,
  ): Promise<{
    message: string;
    application: IJobApplication;
    nextStage: IJobStage | null;
    stageRecord?: IJobApplicationStage;
  }> {
    if (!Types.ObjectId.isValid(applicationId)) {
      throw new BadRequestError(APPLICATION_MESSAGES.INVALID_APPLICATION_ID);
    }

    const application =
      await this._jobApplicationRepository.findById(applicationId);

    if (!application) {
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    const terminalStatuses = [
      "REJECTED",
      "WITHDRAWN",
      "SELECTED",
      "OFFER_SENT",
    ];
    if (terminalStatuses.includes(application.status)) {
      throw new BadRequestError(
        `${APPLICATION_MESSAGES.APPLICATION_ALREADY_FINALIZED} (${application.status})`,
      );
    }

    const jobStages = await this._jobStageRepository.findByJobIdSorted(
      application.jobId.toString(),
    );

    if (!jobStages.length) {
      throw new NotFoundError(APPLICATION_MESSAGES.NO_STAGES_CONFIGURED);
    }

    if (!application.currentStageId) {
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_MISMATCH);
    }

    const currentAppStage = await this._jobApplicationStageRepository.findById(
      application.currentStageId.toString(),
    );

    if (!currentAppStage) {
      throw new BadRequestError(
        APPLICATION_MESSAGES.CURRENT_STAGE_RECORD_MISSING,
      );
    }

    const currentIndex = jobStages.findIndex((s: IJobStage) =>
      s._id.equals(currentAppStage.jobStageId),
    );

    if (currentIndex === -1) {
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_MISMATCH);
    }

    const currentJobStage = jobStages[currentIndex];

    console.log("current app stage : ", currentAppStage);

    if (currentJobStage.name === "offer") {
      throw new BadRequestError(APPLICATION_MESSAGES.OFFER_STAGE_MANUAL_ONLY);
    }

    if (currentAppStage.status === "PASSED") {
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_ALREADY_PASSED);
    }

    if (currentAppStage.status === "FAILED") {
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_FAILED);
    }

    currentAppStage.status = "PASSED";
    currentAppStage.completedAt = new Date();
    if (feedback !== undefined) {
      currentAppStage.feedback = feedback;
    }
    await this._jobApplicationStageRepository.save(currentAppStage);

    const nextStage = jobStages[currentIndex + 1];

    if (!nextStage) {
      application.status = "SELECTED";
      application.currentStageId = undefined;
      application.finalizedAt = new Date();
      await this._jobApplicationRepository.save(application);

      return {
        message: APPLICATION_MESSAGES.ALL_STAGES_COMPLETED,
        application,
        nextStage: null,
      };
    }

    const existingNextStage = await this._jobApplicationStageRepository.findOne(
      {
        applicationId: application._id,
        jobStageId: nextStage._id,
      },
    );

    if (existingNextStage) {
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_ALREADY_STARTED);
    }

    const nextAppStage = await this._jobApplicationStageRepository.create({
      applicationId: application._id,
      jobStageId: nextStage._id,
      status: "IN_PROGRESS",
      startedAt: new Date(),
    });

    application.currentStageId = nextAppStage._id;
    application.status = "IN_PROGRESS";
    await this._jobApplicationRepository.save(application);

    return {
      message: `${APPLICATION_MESSAGES.MOVED_TO_NEXT_STAGE}: ${nextStage.name}`,
      application,
      nextStage,
      stageRecord: nextAppStage,
    };
  }
  //* update application stage
  async updateApplicationStage(
    appStageId: string,
    decision: string,
    feedback: string | undefined,
    recruiterId: string,
  ): Promise<UpdateApplicationStageResult> {
    if (!decision) {
      this._logger.warn({ event: APPLICATION_MESSAGES.DECISION_REQUIRED });
      throw new BadRequestError(APPLICATION_MESSAGES.DECISION_REQUIRED);
    }

    if (decision !== "PASSED" && decision !== "FAILED") {
      this._logger.warn({ event: APPLICATION_MESSAGES.INVALID_DECISION });
      throw new BadRequestError(APPLICATION_MESSAGES.INVALID_DECISION);
    }

    const session = await mongoose.startSession();

    let pendingNotification = null as CreateNotificationData | null;
    let pendingRealtime = null as PendingRealtime | null;

    try {
      let result!: UpdateApplicationStageResult;

      await session.withTransaction(async () => {
        pendingNotification = null;

        const currentAppStage =
          await this._jobApplicationStageRepository.findById(
            appStageId,
            session,
          );

        if (!currentAppStage) {
          this._logger.warn({
            event: APPLICATION_MESSAGES.STAGE_NOT_FOUND,
            appStageId,
          });
          throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);
        }

        if (currentAppStage.status !== "IN_PROGRESS") {
          this._logger.warn({
            event: APPLICATION_MESSAGES.STAGE_ALREADY_ACTIONED,
            appStageId,
          });
          throw new ConflictError(APPLICATION_MESSAGES.STAGE_ALREADY_ACTIONED);
        }

        const application = await this._jobApplicationRepository.findById(
          currentAppStage.applicationId.toString(),
          session,
        );

        if (!application) {
          this._logger.warn({
            event: APPLICATION_MESSAGES.APPLICATION_NOT_FOUND,
            applicationId: currentAppStage.applicationId,
          });
          throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
        }

        if (application.status !== "IN_PROGRESS") {
          this._logger.warn({
            event: APPLICATION_MESSAGES.APPLICATION_NOT_IN_PROGRESS,
            applicationId: application._id,
          });
          throw new BadRequestError(
            APPLICATION_MESSAGES.APPLICATION_NOT_IN_PROGRESS,
          );
        }

        if (
          application.currentStageId?.toString() !==
          currentAppStage._id.toString()
        ) {
          this._logger.warn({
            event: APPLICATION_MESSAGES.STAGE_OUT_OF_SYNC,
            appStageId,
          });
          throw new ConflictError(APPLICATION_MESSAGES.STAGE_OUT_OF_SYNC);
        }

        const job = await this._jobRepository.findById(
          application.jobId.toString(),
          session,
        );

        if (!job) {
          this._logger.warn({
            event: APPLICATION_MESSAGES.JOB_NOT_FOUND,
            jobId: application.jobId,
          });
          throw new NotFoundError(APPLICATION_MESSAGES.JOB_NOT_FOUND);
        }

        if (job.createdBy.toString() !== recruiterId.toString()) {
          this._logger.warn({
            event: APPLICATION_MESSAGES.NOT_AUTHORIZED,
            recruiterId,
            jobId: job._id,
          });
          throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
        }

        const currentJobStage = await this._jobStageRepository.findById(
          currentAppStage.jobStageId.toString(),
          session,
        );

        if (!currentJobStage) {
          this._logger.warn({
            event: APPLICATION_MESSAGES.JOB_STAGE_NOT_FOUND,
            jobStageId: currentAppStage.jobStageId,
          });
          throw new NotFoundError(APPLICATION_MESSAGES.JOB_STAGE_NOT_FOUND);
        }

        const isOfferStage = currentJobStage.name === ("offer" as JobStageName);

        const candidateUserId = application.userId.toString();
        const applicationLink = `/application/${application._id}`;
        const stageLabel = formatStageName(currentJobStage.name);

        pendingRealtime = {
          userIds: [candidateUserId],
          payload: {
            applicationId: application._id.toString(),
            applicationStageId: currentAppStage._id.toString(),
            jobId: job._id.toString(),
            reason: "STAGE_DECIDED",
          },
        };

        await this._jobApplicationStageRepository.findOneAndUpdate(
          { _id: currentAppStage._id.toString() },
          {
            status: decision,
            feedback,
            reviewedBy: recruiterId,
            reviewedAt: new Date(),
            completedAt: new Date(),
          },
          session,
        );

        // ── REJECTED ──────────────────────────────────────────────────────────
        if (decision === "FAILED") {
          const updatedApplication =
            await this._jobApplicationRepository.findOneAndUpdate(
              { _id: application._id.toString() },
              { status: "REJECTED", finalizedAt: new Date() },
              session,
            );

          pendingNotification = {
            userId: candidateUserId,
            type: "APPLICATION_REJECTED",
            title: "Application update",
            message: `Your application for ${job.title} was not taken forward at the ${stageLabel} stage.`,
            link: applicationLink,
          };

          result = {
            application: updatedApplication,
            stageId: currentAppStage._id,
            nextStage: null,
          };
          return;
        }

        // ── PASSED ────────────────────────────────────────────────────────────
        const nextJobStage = isOfferStage
          ? null
          : await this._jobStageRepository.findOne(
              { jobId: job._id.toString(), order: currentJobStage.order + 1 },
              session,
            );

        // ── SELECTED (offer stage, or no stage left) ─────────────────────────
        if (!nextJobStage) {
          const updatedApplication =
            await this._jobApplicationRepository.findOneAndUpdate(
              { _id: application._id.toString() },
              {
                currentStageId: null,
                status: "SELECTED",
                finalizedAt: new Date(),
              },
              session,
            );

          pendingNotification = {
            userId: candidateUserId,
            type: "APPLICATION_SELECTED",
            title: "Congratulations! You're selected",
            message: `You have been selected for ${job.title}.`,
            link: applicationLink,
          };

          result = {
            application: updatedApplication,
            stageId: currentAppStage._id,
            nextStage: null,
          };
          return;
        }

        // ── NEXT STAGE ────────────────────────────────────────────────────────
        const newAppStage = await this._jobApplicationStageRepository.create(
          {
            applicationId: application._id,
            jobStageId: nextJobStage._id,
            status: "IN_PROGRESS",
            startedAt: new Date(),
          },
          session,
        );

        const updatedApplication =
          await this._jobApplicationRepository.findOneAndUpdate(
            { _id: application._id.toString() },
            { currentStageId: newAppStage._id },
            session,
          );

        pendingNotification = {
          userId: candidateUserId,
          type: "APPLICATION_STAGE_UPDATED",
          title: "You moved to the next round",
          message: `You passed ${stageLabel} for ${job.title}. Your next stage is ${formatStageName(nextJobStage.name)}.`,
          link: applicationLink,
        };

        result = {
          application: updatedApplication,
          stageId: currentAppStage._id,
          nextStage: newAppStage,
        };
      });

      if (pendingNotification) {
        const { userId, ...payload } = pendingNotification;
        await this._notificationService.notify(userId, payload);
      }

      if (pendingRealtime) {
        emitApplicationUpdated(
          pendingRealtime.userIds,
          pendingRealtime.payload,
        );
      }

      return result;
    } catch (error) {
      console.error(">>> updateApplicationStage ERROR:", error);
      throw error;
    } finally {
      session.endSession();
    }
  }
  //* move to next round (bulk)
  async moveMultipleToNextStage(
    applicationIds: string[],
    feedback?: string,
  ): Promise<{
    succeeded: { applicationId: string; nextStage: IJobStage | null }[];
    failed: { applicationId: string; reason: string }[];
  }> {
    const succeeded: { applicationId: string; nextStage: IJobStage | null }[] =
      [];
    const failed: { applicationId: string; reason: string }[] = [];

    for (const applicationId of applicationIds) {
      try {
        const result = await this.moveApplicationToNextStage(
          applicationId,
          feedback,
        );
        succeeded.push({ applicationId, nextStage: result.nextStage });
      } catch (error: unknown) {
        failed.push({
          applicationId,
          reason:
            error instanceof Error
              ? error.message
              : "Failed to move application",
        });
      }
    }

    return { succeeded, failed };
  }
  //* get application stage details
  async getJobApplicationStageDetails(
    userId: string,
    applicationId: string,
    jobStageId: string,
  ): Promise<ApplicationStageDetailsResult> {
    if (!userId) {
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    const application =
      await this._jobApplicationRepository.findById(applicationId);
    if (!application) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.APPLICATION_NOT_FOUND,
        applicationId,
      });
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    // Only the candidate who owns this application can view it
    if (application.userId.toString() !== userId.toString()) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.NOT_AUTHORIZED,
        userId,
        applicationId,
      });
      throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
    }

    const jobStage = await this._jobStageRepository.findById(jobStageId);
    if (!jobStage) {
      this._logger.warn({
        event: JOB_MESSAGES.STAGE_NOT_FOUND,
        jobStageId,
      });
      throw new NotFoundError(JOB_MESSAGES.STAGE_NOT_FOUND);
    }

    // Sanity check: this jobStage must actually belong to this application's job
    if (jobStage.jobId.toString() !== application.jobId.toString()) {
      this._logger.warn({
        event: JOB_MESSAGES.STAGE_NOT_BELONG_TO_APPLICATION,
        jobStageId,
        applicationId,
      });
      throw new BadRequestError(JOB_MESSAGES.STAGE_NOT_BELONG_TO_APPLICATION);
    }

    // May be null if the candidate hasn't reached this stage yet (lazy creation)
    // May be null if the candidate hasn't reached this stage yet (lazy creation)
    const applicationStage = await this._jobApplicationStageRepository.findOne({
      applicationId,
      jobStageId,
    });

    if (!applicationStage) {
      return { jobStage, applicationStage: null };
    }

    const plain: IJobApplicationStage =
      typeof applicationStage.toObject === "function"
        ? applicationStage.toObject()
        : applicationStage;

    return {
      jobStage,
      applicationStage: withDocumentViews(withOfferLetterView(plain)),
    };
  }
  //* add or edit assessment responce
  async addOrEditAssessmentResponse(
    userId: string,
    applicationId: string,
    jobStageId: string,
    text: string | undefined,
    file: Express.Multer.File | undefined,
  ): Promise<IJobApplicationStage> {
    if (!userId) {
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    const application =
      await this._jobApplicationRepository.findById(applicationId);
    if (!application) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.APPLICATION_NOT_FOUND,
        applicationId,
      });
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    if (application.userId.toString() !== userId.toString()) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.NOT_AUTHORIZED,
        userId,
        applicationId,
      });
      throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
    }

    const jobStage = await this._jobStageRepository.findById(jobStageId);
    if (!jobStage) {
      this._logger.warn({
        event: JOB_MESSAGES.JOB_STAGE_NOT_FOUND,
        jobStageId,
      });
      throw new NotFoundError(JOB_MESSAGES.JOB_STAGE_NOT_FOUND);
    }

    if (jobStage.jobId.toString() !== application.jobId.toString()) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.STAGE_MISMATCH,
        jobStageId,
        applicationId,
      });
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_MISMATCH);
    }

    if (jobStage.name !== "assessment") {
      this._logger.warn({
        event: APPLICATION_MESSAGES.NOT_ASSESSMENT_STAGE,
        jobStageId,
      });
      throw new BadRequestError(APPLICATION_MESSAGES.NOT_ASSESSMENT_STAGE);
    }

    if (!jobStage.assessmentTaskDescription) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.TASK_NOT_ADDED,
        jobStageId,
      });
      throw new BadRequestError(APPLICATION_MESSAGES.TASK_NOT_ADDED);
    }

    const applicationStage = await this._jobApplicationStageRepository.findOne({
      applicationId,
      jobStageId,
    });
    if (!applicationStage) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.STAGE_NOT_FOUND,
        applicationId,
        jobStageId,
      });
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);
    }

    // Once the recruiter has passed/failed this stage, lock further edits
    if (applicationStage.status !== "IN_PROGRESS") {
      this._logger.warn({
        event: APPLICATION_MESSAGES.STAGE_NOT_EDITABLE,
        applicationStageId: applicationStage._id,
      });
      throw new BadRequestError(APPLICATION_MESSAGES.STAGE_NOT_EDITABLE);
    }

    const existingAsset = applicationStage.assessmentResponseAttachment;

    const hadResponseBefore = Boolean(
      applicationStage.assessmentSubmittedAt ||
      applicationStage.assessmentResponseText ||
      existingAsset ||
      applicationStage.assessmentResponseAttachmentUrl,
    );

    // validate before uploading, so a rejected request never leaves a file behind
    const hasExistingAttachment = !!(
      existingAsset || applicationStage.assessmentResponseAttachmentUrl
    );
    if (!text && !file && !hasExistingAttachment) {
      throw new BadRequestError(APPLICATION_MESSAGES.RESPONSE_REQUIRED);
    }

    let uploaded: UploadedAsset | undefined;
    let newAttachment: IStoredFile | undefined;

    if (file) {
      try {
        uploaded = await this._cloudinaryService.uploadAttachment(
          file,
          "assessment-response",
        );
      } catch (_error) {
        throw new InternalServerError(UPLOAD_MESSAGES.UPLOAD_FAILED);
      }
      newAttachment = {
        name: file.originalname,
        publicId: uploaded.publicId,
        resourceType: uploaded.resourceType,
        format: uploaded.format,
        deliveryType: uploaded.deliveryType,
      };
    }

    const dto: AddAssessmentResponseDto = { text };
    const entity = ApplicationStageMapper.toAssessmentResponseEntity(
      dto,
      newAttachment,
    );

    let updated;
    try {
      updated = await this._jobApplicationStageRepository.findOneAndUpdate(
        { _id: applicationStage._id.toString() },
        entity,
      );
    } catch (error) {
      // don't leave an orphaned private file if the DB write fails
      if (uploaded) {
        await this._cloudinaryService
          .deleteFile(
            uploaded.publicId,
            uploaded.resourceType,
            uploaded.deliveryType,
          )
          .catch((e) =>
            this._logger.warn({
              event: "ORPHAN_ASSESSMENT_CLEANUP_FAILED",
              error: e,
            }),
          );
      }
      throw error;
    }

    // a replaced private file is no longer referenced anywhere, so remove it
    if (newAttachment && existingAsset) {
      await this._cloudinaryService
        .deleteFile(
          existingAsset.publicId,
          existingAsset.resourceType,
          existingAsset.deliveryType,
        )
        .catch((e) =>
          this._logger.warn({
            event: "OLD_ASSESSMENT_FILE_DELETE_FAILED",
            error: e,
          }),
        );
    }

    try {
      const job = await this._jobRepository.findById(
        application.jobId.toString(),
      );

      if (job) {
        const recruiterId = job.createdBy.toString();

        emitApplicationUpdated([recruiterId], {
          applicationId: application._id.toString(),
          applicationStageId: applicationStage._id.toString(),
          jobId: job._id.toString(),
          reason: "ASSESSMENT_SUBMITTED",
        });

        if (!hadResponseBefore) {
          await this._notificationService.notify(recruiterId, {
            type: "ASSESSMENT_SUBMITTED",
            title: "Assessment submitted",
            message: `A candidate submitted their assessment for ${job.title}.`,
            link: `/company/recruiter/job/${job._id}/stage/${jobStage._id}`,
          });
        }
      }
    } catch (error) {
      this._logger.error({
        event: "ASSESSMENT_REALTIME_FAILED",
        applicationId,
        jobStageId,
        error: error instanceof Error ? error.message : error,
      });
    }

    return updated as IJobApplicationStage;
  }
  //* udpate verification documents
  async updateDocumentsForVerification(
    userId: string,
    applicationStageId: string,
    keepUrls: string[],
    files: Express.Multer.File[],
  ): Promise<VerificationDocumentView[]> {
    if (!userId) {
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    const applicationStage =
      await this._jobApplicationStageRepository.findById(applicationStageId);

    if (!applicationStage)
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);

    if (applicationStage.status !== "IN_PROGRESS") {
      throw new ForbiddenError(
        DOCUMENT_VERIFICATION_MESSAGES.STAGE_ALREADY_DECIDED,
      );
    }

    const application = await this._jobApplicationRepository.findById(
      applicationStage?.applicationId.toString(),
    );
    if (!application)
      throw new NotFoundError(
        DOCUMENT_VERIFICATION_MESSAGES.APPLICATION_NOT_FOUND,
      );
    if (application.userId.toString() !== userId.toString()) {
      this._logger.warn({
        event: DOCUMENT_VERIFICATION_MESSAGES.NOT_AUTHORIZED,
        userId,
        applicationId: application?._id,
      });
      throw new ForbiddenError(DOCUMENT_VERIFICATION_MESSAGES.NOT_AUTHORIZED);
    }
    if (application.status !== "IN_PROGRESS") {
      throw new ForbiddenError(
        DOCUMENT_VERIFICATION_MESSAGES.APPLICATION_NOT_ACTIVE,
      );
    }

    // Stage must be a document verification stage of the same job
    const stage = await this._jobStageRepository.findById(
      applicationStage?.jobStageId.toString(),
    );
    if (!stage)
      throw new NotFoundError(DOCUMENT_VERIFICATION_MESSAGES.STAGE_NOT_FOUND);
    if (stage.name !== "document_verification") {
      throw new BadRequestError(
        DOCUMENT_VERIFICATION_MESSAGES.NOT_DOCUMENT_VERIFICATION_STAGE,
      );
    }
    if (stage.jobId.toString() !== application.jobId.toString()) {
      throw new BadRequestError(DOCUMENT_VERIFICATION_MESSAGES.STAGE_MISMATCH);
    }

    // Kept ids must already be on this stage (no injecting arbitrary ids)
    const currentPrivate = applicationStage.verificationDocuments ?? [];
    const currentLegacy = applicationStage.documents ?? [];
    const keep = [...new Set(keepUrls)]; // now ids: publicIds for new files, urls for legacy ones

    const knownIds = new Set([
      ...currentPrivate.map((d) => d.publicId),
      ...currentLegacy,
    ]);
    if (keep.some((id) => !knownIds.has(id))) {
      throw new BadRequestError(
        DOCUMENT_VERIFICATION_MESSAGES.UNKNOWN_DOCUMENT,
      );
    }

    const keptPrivate = currentPrivate.filter((d) => keep.includes(d.publicId));
    const keptLegacy = currentLegacy.filter((url) => keep.includes(url));
    const removedPrivate = currentPrivate.filter(
      (d) => !keep.includes(d.publicId),
    );

    // Upload new files; if any fails, remove the ones that already succeeded and save nothing
    const results = await Promise.allSettled(
      files.map((file) =>
        this._cloudinaryService.uploadAttachment(
          file,
          "verification-documents",
        ),
      ),
    );
    const uploadedAssets = results.flatMap((r) =>
      r.status === "fulfilled" ? [r.value] : [],
    );

    const removeUploaded = () =>
      Promise.all(
        uploadedAssets.map((a) =>
          this._cloudinaryService
            .deleteFile(a.publicId, a.resourceType, a.deliveryType)
            .catch((e) =>
              this._logger.warn({
                event: "ORPHAN_DOCUMENT_CLEANUP_FAILED",
                error: e,
              }),
            ),
        ),
      );

    if (results.some((r) => r.status === "rejected")) {
      await removeUploaded();
      this._logger.error({
        userId,
        applicationId: application._id,
        event: CLOUDINARY_MESSAGES.UPLOAD_FAILED,
      });
      throw new InternalServerError(CLOUDINARY_MESSAGES.UPLOAD_FAILED);
    }

    const newDocs: IStoredFile[] = uploadedAssets.map((a, i) => ({
      name: files[i].originalname,
      publicId: a.publicId,
      resourceType: a.resourceType,
      format: a.format,
      deliveryType: a.deliveryType,
    }));

    try {
      await this._jobApplicationStageRepository.findOneAndUpdate(
        { _id: applicationStage._id },
        {
          verificationDocuments: [...keptPrivate, ...newDocs],
          documents: keptLegacy,
        },
      );
    } catch (error) {
      await removeUploaded();
      throw error;
    }

    // files the candidate removed are no longer referenced anywhere
    await Promise.all(
      removedPrivate.map((d) =>
        this._cloudinaryService
          .deleteFile(d.publicId, d.resourceType, d.deliveryType)
          .catch((e) =>
            this._logger.warn({
              event: "OLD_DOCUMENT_DELETE_FAILED",
              error: e,
            }),
          ),
      ),
    );

    const hadDocumentsBefore = currentPrivate.length + currentLegacy.length > 0;
    const total = keptPrivate.length + keptLegacy.length + newDocs.length;
    const changed =
      newDocs.length > 0 ||
      removedPrivate.length > 0 ||
      keptLegacy.length !== currentLegacy.length;

    if (changed) {
      try {
        const job = await this._jobRepository.findById(
          application.jobId.toString(),
        );

        if (job) {
          const recruiterId = job.createdBy.toString();

          emitApplicationUpdated([recruiterId], {
            applicationId: application._id.toString(),
            applicationStageId: applicationStage._id.toString(),
            jobId: job._id.toString(),
            reason: "DOCUMENTS_UPDATED",
          });

          if (total > 0) {
            await this._notificationService.notify(recruiterId, {
              type: "DOCUMENTS_UPDATED",
              title: hadDocumentsBefore
                ? "Documents updated"
                : "Documents submitted",
              message: hadDocumentsBefore
                ? `A candidate updated their verification documents for ${job.title}.`
                : `A candidate submitted their verification documents for ${job.title}.`,
              link: `/company/recruiter/job/${job._id}/stage/${stage._id}`,
            });
          }
        }
      } catch (error) {
        this._logger.error({
          event: "DOCUMENTS_REALTIME_FAILED",
          applicationId: application._id,
          applicationStageId,
          error: error instanceof Error ? error.message : error,
        });
      }
    }

    return [
      ...keptPrivate.map((d) => ({ id: d.publicId, name: d.name })),
      ...newDocs.map((d) => ({ id: d.publicId, name: d.name })),
      ...keptLegacy.map((url) => ({
        id: url,
        name: url.split("/").pop() ?? "document",
      })),
    ];
  }
  //* upload offer letter
  async uploadOfferLetter(
    appStageId: string,
    recruiterId: string,
    file: Express.Multer.File | undefined,
  ): Promise<{ offerLetter: { name: string } }> {
    if (!file) {
      throw new BadRequestError(APPLICATION_MESSAGES.OFFER_LETTER_REQUIRED);
    }

    const appStage =
      await this._jobApplicationStageRepository.findById(appStageId);
    if (!appStage) {
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);
    }

    const application = await this._jobApplicationRepository.findById(
      appStage.applicationId.toString(),
    );
    if (!application) {
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    const job = await this._jobRepository.findById(
      application.jobId.toString(),
    );
    if (!job) {
      throw new NotFoundError(APPLICATION_MESSAGES.JOB_NOT_FOUND);
    }

    if (job.createdBy.toString() !== recruiterId.toString()) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.NOT_AUTHORIZED,
        recruiterId,
        jobId: job._id,
      });
      throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
    }

    const jobStage = await this._jobStageRepository.findById(
      appStage.jobStageId.toString(),
    );
    if (!jobStage) {
      throw new NotFoundError(APPLICATION_MESSAGES.JOB_STAGE_NOT_FOUND);
    }
    if (jobStage.name !== ("offer" as JobStageName)) {
      throw new BadRequestError(APPLICATION_MESSAGES.NOT_OFFER_STAGE);
    }

    if (appStage.offerResponse) {
      throw new ConflictError(APPLICATION_MESSAGES.OFFER_ALREADY_RESPONDED);
    }

    const hadLetterBefore = Boolean(
      appStage.offerLetter || appStage.offerLetterUrl,
    );

    let uploaded: UploadedAsset;
    try {
      uploaded = await this._cloudinaryService.uploadAttachment(
        file,
        "offer-letters",
      );
    } catch (error) {
      this._logger.error({
        recruiterId,
        appStageId,
        event: CLOUDINARY_MESSAGES.UPLOAD_FAILED,
        error,
      });
      throw new InternalServerError(CLOUDINARY_MESSAGES.UPLOAD_FAILED);
    }

    const removeUploaded = () =>
      this._cloudinaryService
        .deleteFile(
          uploaded.publicId,
          uploaded.resourceType,
          uploaded.deliveryType,
        )
        .catch((e) =>
          this._logger.warn({
            event: "ORPHAN_OFFER_LETTER_CLEANUP_FAILED",
            error: e,
          }),
        );

    const offerLetter: IStoredFile = {
      name: file.originalname,
      publicId: uploaded.publicId,
      resourceType: uploaded.resourceType,
      format: uploaded.format,
      deliveryType: uploaded.deliveryType,
    };

    let updated;
    try {
      updated = await this._jobApplicationStageRepository.findOneAndUpdate(
        { _id: appStage._id.toString(), offerResponse: null },
        { offerLetter },
      );
    } catch (error) {
      await removeUploaded();
      throw error;
    }
    if (!updated) {
      await removeUploaded(); // the candidate responded while we were uploading
      throw new ConflictError(APPLICATION_MESSAGES.OFFER_ALREADY_RESPONDED);
    }

    // a replaced private letter is no longer referenced anywhere, so remove it
    if (appStage.offerLetter?.publicId) {
      await this._cloudinaryService
        .deleteFile(
          appStage.offerLetter.publicId,
          appStage.offerLetter.resourceType,
          appStage.offerLetter.deliveryType,
        )
        .catch((e) =>
          this._logger.warn({
            event: "OLD_OFFER_LETTER_DELETE_FAILED",
            error: e,
          }),
        );
    }

    const candidateUserId = application.userId.toString();

    emitApplicationUpdated([candidateUserId], {
      applicationId: application._id.toString(),
      applicationStageId: appStage._id.toString(),
      jobId: job._id.toString(),
      reason: "OFFER_LETTER_UPLOADED",
    });

    await this._notificationService.notify(candidateUserId, {
      type: hadLetterBefore ? "OFFER_LETTER_UPDATED" : "OFFER_LETTER_RECEIVED",
      title: hadLetterBefore ? "Offer letter updated" : "You have an offer!",
      message: hadLetterBefore
        ? `Your offer letter for ${job.title} was updated. Please review it.`
        : `Your offer letter for ${job.title} is ready. Please review it and respond.`,
      link: `/application/${application._id}`,
    });

    return { offerLetter: { name: offerLetter.name } };
  }
  //* candidate: accept or decline the offer
  async updateOfferResponse(
    appStageId: string,
    userId: string,
    response: string,
  ): Promise<{ offerResponse: "ACCEPTED" | "DECLINED" }> {
    if (response !== "ACCEPTED" && response !== "DECLINED") {
      throw new BadRequestError(APPLICATION_MESSAGES.INVALID_OFFER_RESPONSE);
    }

    const appStage =
      await this._jobApplicationStageRepository.findById(appStageId);
    if (!appStage) {
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);
    }

    const application = await this._jobApplicationRepository.findById(
      appStage.applicationId.toString(),
    );
    if (!application) {
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    if (application.userId.toString() !== userId.toString()) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.NOT_AUTHORIZED,
        userId,
        appStageId,
      });
      throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
    }

    const jobStage = await this._jobStageRepository.findById(
      appStage.jobStageId.toString(),
    );
    if (!jobStage) {
      throw new NotFoundError(APPLICATION_MESSAGES.JOB_STAGE_NOT_FOUND);
    }
    if (jobStage.name !== ("offer" as JobStageName)) {
      throw new BadRequestError(APPLICATION_MESSAGES.NOT_OFFER_STAGE);
    }

    if (!appStage.offerLetterUrl) {
      throw new BadRequestError(APPLICATION_MESSAGES.OFFER_LETTER_NOT_SENT);
    }

    if (appStage.offerResponse) {
      throw new ConflictError(APPLICATION_MESSAGES.OFFER_ALREADY_RESPONDED);
    }

    const updated = await this._jobApplicationStageRepository.findOneAndUpdate(
      { _id: appStage._id.toString(), offerResponse: null },
      { offerResponse: response },
    );
    if (!updated) {
      throw new ConflictError(APPLICATION_MESSAGES.OFFER_ALREADY_RESPONDED);
    }

    try {
      const job = await this._jobRepository.findById(
        application.jobId.toString(),
      );

      if (job) {
        const recruiterId = job.createdBy.toString();
        const accepted = response === "ACCEPTED";

        emitApplicationUpdated([recruiterId], {
          applicationId: application._id.toString(),
          applicationStageId: appStage._id.toString(),
          jobId: job._id.toString(),
          reason: "OFFER_RESPONDED",
        });

        await this._notificationService.notify(recruiterId, {
          type: accepted ? "OFFER_ACCEPTED" : "OFFER_DECLINED",
          title: accepted ? "Offer accepted" : "Offer declined",
          message: accepted
            ? `A candidate accepted your offer for ${job.title}.`
            : `A candidate declined your offer for ${job.title}.`,
          link: `/company/recruiter/job/${job._id}/stage/${jobStage._id}`,
        });
      }
    } catch (error) {
      this._logger.error({
        event: "OFFER_RESPONSE_REALTIME_FAILED",
        appStageId,
        error: error instanceof Error ? error.message : error,
      });
    }
    return { offerResponse: response };
  }
  //* candidate: withdraw application
  async withdrawApplication(
    appId: string,
    userId: string,
  ): Promise<IJobApplication> {
    const user = await this._userRepository.findById(userId);
    if (!user) {
      this._logger.warn({
        event: USER_MESSAGES.USER_NOT_FOUND,
        userId,
      });
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    const application = await this._jobApplicationRepository.findById(appId);
    if (!application) {
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);
    }

    if (application.userId.toString() !== userId.toString()) {
      this._logger.warn({
        event: APPLICATION_MESSAGES.NOT_AUTHORIZED,
        userId,
      });
      throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
    }

    const job = await this._jobRepository.findById(
      application?.jobId?.toString(),
    );
    if (!job) {
      this._logger.warn({
        event: JOB_MESSAGES.JOB_NOT_FOUND,
        userId,
      });
      throw new NotFoundError(JOB_MESSAGES.JOB_NOT_FOUND);
    }

    if (application?.status != "IN_PROGRESS") {
      this._logger.warn({
        event: APPLICATION_MESSAGES.APPLICATION_NOT_IN_PROGRESS,
        userId,
      });
      throw new ForbiddenError(
        APPLICATION_MESSAGES.APPLICATION_NOT_IN_PROGRESS,
      );
    }

    const updatedApplication =
      await this._jobApplicationRepository.findOneAndUpdate(
        { _id: appId },
        { status: "WITHDRAWN" },
      );

    if (!updatedApplication) {
      throw new ForbiddenError(
        APPLICATION_MESSAGES.APPLICATION_NOT_IN_PROGRESS,
      );
    }

    emitApplicationUpdated([job.createdBy.toString()], {
      applicationId: application._id.toString(),
      jobId: job._id.toString(),
      reason: "APPLICATION_WITHDRAWN",
    });

    await this._notificationService.notify(job.createdBy.toString(), {
      type: "APPLICATION_WITHDRAWN",
      title: "Application Withdrawn",
      message: `Application withdrawn by ${user.name}`,
      link: `/application/${application._id}`,
    });

    return updatedApplication ?? application;
  }
  //* get application resume
  async getApplicationResumeUrl(
    requesterId: string,
    applicationId: string,
  ): Promise<{ url: string }> {
    const application =
      await this._jobApplicationRepository.findById(applicationId);
    if (!application)
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);

    if (!(await this.canViewApplicationResume(requesterId, application))) {
      throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);
    }

    const r = application.resume;
    if (r?.publicId) {
      return {
        url: this._cloudinaryService.getSignedUrl(
          {
            publicId: r.publicId,
            resourceType: r.resourceType,
            format: r.format ?? r.name.split(".").pop(),
          },
          10 * 60, // opened right away, so 10 minutes is plenty
        ),
      };
    }

    const legacyUrl = r?.url ?? application.resumeUrl;
    if (!legacyUrl) throw new NotFoundError(PROFILE_MESSAGES.RESUME_NOT_FOUND);
    return { url: legacyUrl }; // old public resume, unchanged
  }
  //* get assessment file
  async getAssessmentResponseFileUrl(
    requesterId: string,
    applicationId: string,
    jobStageId: string,
  ): Promise<{ url: string }> {
    const application =
      await this._jobApplicationRepository.findById(applicationId);
    if (!application)
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);

    // the candidate who submitted it, or the recruiter who owns the job
    let allowed = application.userId.toString() === requesterId;
    if (!allowed) {
      const job = await this._jobRepository.findById(
        application.jobId.toString(),
      );
      allowed = !!job && job.createdBy.toString() === requesterId;
    }
    if (!allowed) throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);

    const applicationStage = await this._jobApplicationStageRepository.findOne({
      applicationId,
      jobStageId,
    });
    if (!applicationStage)
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);

    const a = applicationStage.assessmentResponseAttachment;
    if (a?.publicId) {
      return {
        url: this._cloudinaryService.getSignedUrl(
          {
            publicId: a.publicId,
            resourceType: a.resourceType,
            format: a.format ?? a.name.split(".").pop(),
          },
          10 * 60,
        ),
      };
    }

    const legacyUrl = applicationStage.assessmentResponseAttachmentUrl;
    if (!legacyUrl)
      throw new NotFoundError(APPLICATION_MESSAGES.ATTACHMENT_NOT_FOUND); // add this constant
    return { url: legacyUrl }; // old public file, unchanged
  }
  //* get documents view
  async getVerificationDocumentUrl(
    requesterId: string,
    applicationStageId: string,
    documentId: string,
  ): Promise<{ url: string }> {
    const applicationStage =
      await this._jobApplicationStageRepository.findById(applicationStageId);
    if (!applicationStage)
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);

    const application = await this._jobApplicationRepository.findById(
      applicationStage.applicationId.toString(),
    );
    if (!application)
      throw new NotFoundError(
        DOCUMENT_VERIFICATION_MESSAGES.APPLICATION_NOT_FOUND,
      );

    // the candidate who uploaded them, or the recruiter who owns the job
    let allowed = application.userId.toString() === requesterId;
    if (!allowed) {
      const job = await this._jobRepository.findById(
        application.jobId.toString(),
      );
      allowed = !!job && job.createdBy.toString() === requesterId;
    }
    if (!allowed)
      throw new ForbiddenError(DOCUMENT_VERIFICATION_MESSAGES.NOT_AUTHORIZED);

    const doc = (applicationStage.verificationDocuments ?? []).find(
      (d) => d.publicId === documentId,
    );
    if (doc) {
      this._logger.info({
        event: "VERIFICATION_DOCUMENT_ACCESSED",
        requesterId,
        applicationStageId,
        publicId: doc.publicId,
      });
      return {
        url: this._cloudinaryService.getSignedUrl(
          {
            publicId: doc.publicId,
            resourceType: doc.resourceType,
            format: doc.format ?? doc.name.split(".").pop(),
          },
          5 * 60, // the most sensitive files get the shortest link
        ),
      };
    }

    const legacy = (applicationStage.documents ?? []).find(
      (u) => u === documentId,
    );
    if (!legacy)
      throw new NotFoundError(DOCUMENT_VERIFICATION_MESSAGES.UNKNOWN_DOCUMENT);
    return { url: legacy }; // old public document, unchanged
  }
  //* get offer letter
  async getOfferLetterUrl(
    requesterId: string,
    applicationStageId: string,
  ): Promise<{ url: string }> {
    const appStage =
      await this._jobApplicationStageRepository.findById(applicationStageId);
    if (!appStage)
      throw new NotFoundError(APPLICATION_MESSAGES.STAGE_NOT_FOUND);

    const application = await this._jobApplicationRepository.findById(
      appStage.applicationId.toString(),
    );
    if (!application)
      throw new NotFoundError(APPLICATION_MESSAGES.APPLICATION_NOT_FOUND);

    // the candidate the offer is for, or the recruiter who owns the job
    let allowed = application.userId.toString() === requesterId;
    if (!allowed) {
      const job = await this._jobRepository.findById(
        application.jobId.toString(),
      );
      allowed = !!job && job.createdBy.toString() === requesterId;
    }
    if (!allowed) throw new ForbiddenError(APPLICATION_MESSAGES.NOT_AUTHORIZED);

    const letter = appStage.offerLetter;
    if (letter?.publicId) {
      return {
        url: this._cloudinaryService.getSignedUrl(
          {
            publicId: letter.publicId,
            resourceType: letter.resourceType,
            format: letter.format ?? letter.name.split(".").pop(),
          },
          10 * 60,
        ),
      };
    }

    if (!appStage.offerLetterUrl)
      throw new NotFoundError(APPLICATION_MESSAGES.OFFER_LETTER_REQUIRED);
    return { url: appStage.offerLetterUrl }; // old public letter, unchanged
  }
}
