import { injectable } from "inversify";
import { BaseRepository } from "../../base/implementation/base.repository";
import {
  IJobApplicationStage,
  JobApplicationStageModel,
} from "../../../models/job-application/job.application.stage.model";
import { IJobApplicationStageRepository } from "../interface/IJobApplicationStageRepository";
import { Types, PipelineStage } from "mongoose";
import { INTERVIEW_STAGE_NAMES } from "../../../constants/interview/interview";

export const DOCUMENT_VIEWS_EXPR = {
  $concatArrays: [
    {
      $map: {
        input: { $ifNull: ["$verificationDocuments", []] },
        as: "d",
        in: { id: "$$d.publicId", name: "$$d.name" },
      },
    },
    {
      $map: {
        input: { $ifNull: ["$documents", []] },
        as: "u",
        in: {
          id: "$$u", // legacy public file: the id is the url itself
          name: { $arrayElemAt: [{ $split: ["$$u", "/"] }, -1] },
        },
      },
    },
  ],
};

@injectable()
export class JobApplicationStageRepository
  extends BaseRepository<IJobApplicationStage>
  implements IJobApplicationStageRepository
{
  constructor() {
    super(JobApplicationStageModel);
  }
  //* find by stage id paginated
  async findByStageIdPaginated<T = unknown>(
    stageId: Types.ObjectId,
    stageName: string,
    {
      search,
      status,
      page,
      limit,
    }: { search?: string; status?: string; page: number; limit: number },
  ): Promise<{ data: T[]; total: number }> {
    const objectStageId =
      typeof stageId === "string" ? new Types.ObjectId(stageId) : stageId;

    const pipeline: PipelineStage[] = [
      { $match: { jobStageId: objectStageId } },
      {
        $lookup: {
          from: "jobapplications",
          localField: "applicationId",
          foreignField: "_id",
          as: "application",
        },
      },
      { $unwind: { path: "$application", preserveNullAndEmptyArrays: true } },
    ];

    if (status) {
      pipeline.push({ $match: { "application.status": status } });
    }

    pipeline.push(
      {
        $lookup: {
          from: "users",
          localField: "application.userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
    );

    if (search) {
      pipeline.push({
        $match: { "user.name": { $regex: search, $options: "i" } },
      });
    }

    const isInterviewStage = INTERVIEW_STAGE_NAMES.includes(stageName);
    const isOfferStage = stageName === "offer";
    const isAssessmentStage = stageName === "assessment";

    const dataStages: PipelineStage[] = [
      { $sort: { "application.appliedAt": -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ];

    // ---- Interview lookups (interview-type stages only) ----

    if (isInterviewStage) {
      dataStages.push(
        // Latest interview request
        {
          $lookup: {
            from: "interviewrequests",
            let: { applicationStageId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $eq: ["$jobApplicationStageId", "$$applicationStageId"],
                  },
                },
              },
              { $sort: { createdAt: -1 } },
              { $limit: 1 },
            ],
            as: "latestInterviewRequest",
          },
        },
        {
          $unwind: {
            path: "$latestInterviewRequest",
            preserveNullAndEmptyArrays: true,
          },
        },

        // Populate interviewer in the latest request
        {
          $lookup: {
            from: "users",
            localField: "latestInterviewRequest.interviewerId",
            foreignField: "_id",
            as: "latestRequestInterviewer",
          },
        },
        {
          $unwind: {
            path: "$latestRequestInterviewer",
            preserveNullAndEmptyArrays: true,
          },
        },

        // Existing latest interview lookup
        {
          $lookup: {
            from: "interviews",
            let: { appId: "$applicationId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$jobApplicationId", "$$appId"] },
                      { $eq: ["$jobStageId", objectStageId] },
                    ],
                  },
                },
              },
              { $sort: { createdAt: -1 } },
              { $limit: 1 },
            ],
            as: "latestInterview",
          },
        },
        {
          $unwind: {
            path: "$latestInterview",
            preserveNullAndEmptyArrays: true,
          },
        },

        {
          $addFields: {
            // Complete latest interview request
            interviewRequest: {
              $cond: [
                { $ifNull: ["$latestInterviewRequest._id", false] },
                {
                  $mergeObjects: [
                    "$latestInterviewRequest",
                    {
                      interviewerId: {
                        $cond: [
                          {
                            $ifNull: ["$latestRequestInterviewer._id", false],
                          },
                          {
                            _id: "$latestRequestInterviewer._id",
                            name: "$latestRequestInterviewer.name",
                            email: "$latestRequestInterviewer.email",
                          },
                          null,
                        ],
                      },
                    },
                  ],
                },
                null,
              ],
            },

            resolvedInterviewerId: {
              $ifNull: [
                "$latestInterview.interviewerId",
                "$latestInterviewRequest.interviewerId",
              ],
            },
          },
        },

        // Existing interviewer lookup for interviewProgress
        {
          $lookup: {
            from: "users",
            localField: "resolvedInterviewerId",
            foreignField: "_id",
            as: "interviewerUser",
          },
        },
        {
          $unwind: {
            path: "$interviewerUser",
            preserveNullAndEmptyArrays: true,
          },
        },

        // Existing interview progress
        {
          $addFields: {
            interviewProgress: {
              status: {
                $switch: {
                  branches: [
                    {
                      case: {
                        $eq: [
                          { $ifNull: ["$latestInterview.status", null] },
                          "COMPLETED",
                        ],
                      },
                      then: "COMPLETED",
                    },
                    {
                      case: {
                        $eq: [
                          { $ifNull: ["$latestInterview.status", null] },
                          "SCHEDULED",
                        ],
                      },
                      then: "WAITING_FOR_RESULT",
                    },
                    {
                      case: {
                        $eq: [
                          { $ifNull: ["$latestInterviewRequest.status", null] },
                          "PENDING",
                        ],
                      },
                      then: "REQUESTED",
                    },
                    {
                      case: {
                        $eq: [
                          { $ifNull: ["$latestInterviewRequest.status", null] },
                          "REJECTED",
                        ],
                      },
                      then: "REJECTED",
                    },
                  ],
                  default: "NOT_REQUESTED",
                },
              },
              scheduledAt: {
                $ifNull: [
                  "$latestInterview.scheduledAt",
                  "$latestInterviewRequest.scheduledAt",
                ],
              },
              duration: {
                $ifNull: [
                  "$latestInterview.duration",
                  "$latestInterviewRequest.duration",
                ],
              },
              interviewer: {
                $cond: [
                  { $ifNull: ["$interviewerUser._id", false] },
                  {
                    _id: "$interviewerUser._id",
                    name: "$interviewerUser.name",
                    email: "$interviewerUser.email",
                  },
                  null,
                ],
              },
              feedback: "$latestInterview.feedback",
              score: "$latestInterview.score",
              feedbackSubmittedAt: "$latestInterview.feedbackSubmittedAt",
              rejectionReason: "$latestInterviewRequest.rejectionReason",
              interviewRequestId: "$latestInterviewRequest._id",
              interviewId: "$latestInterview._id",
            },
          },
        },
      );
    }

    // ---- Offer stage: resolve offerSentBy user ----
    if (isOfferStage) {
      dataStages.push(
        {
          $lookup: {
            from: "users",
            localField: "offerSentBy",
            foreignField: "_id",
            as: "offerSentByUser",
          },
        },
        {
          $unwind: {
            path: "$offerSentByUser",
            preserveNullAndEmptyArrays: true,
          },
        },
      );
    }

    // ---- Build applicationStage details depending on stage type ----
    const applicationStageProjection: Record<string, unknown> = {
      _id: "$_id",
      applicationId: "$applicationId",
      jobStageId: "$jobStageId",
      status: "$status",
      feedback: "$feedback",
      documents: DOCUMENT_VIEWS_EXPR,
      startedAt: "$startedAt",
      completedAt: "$completedAt",
      createdAt: "$createdAt",
      updatedAt: "$updatedAt",
    };

    if (isInterviewStage) {
      applicationStageProjection.interviewProgress = "$interviewProgress";
      applicationStageProjection.interviewRequest = "$interviewRequest";
    } else if (isOfferStage) {
      applicationStageProjection.offerLetter = {
        $cond: [
          {
            $or: [
              { $ifNull: ["$offerLetter.publicId", false] },
              { $ifNull: ["$offerLetterUrl", false] },
            ],
          },
          { name: { $ifNull: ["$offerLetter.name", "Offer letter"] } },
          null,
        ],
      };
      applicationStageProjection.offeredSalary = "$offeredSalary";
      applicationStageProjection.joiningDate = "$joiningDate";
      applicationStageProjection.offerSentAt = "$offerSentAt";
      applicationStageProjection.offerSentBy = {
        $cond: [
          { $ifNull: ["$offerSentByUser._id", false] },
          {
            _id: "$offerSentByUser._id",
            name: "$offerSentByUser.name",
            email: "$offerSentByUser.email",
          },
          null,
        ],
      };
      applicationStageProjection.offerResponse = "$offerResponse";
      applicationStageProjection.offerRespondedAt = "$offerRespondedAt";
    } else if (isAssessmentStage) {
      applicationStageProjection.assessmentResponseText =
        "$assessmentResponseText";
      applicationStageProjection.assessmentResponseAttachmentUrl =
        "$assessmentResponseAttachmentUrl";
      applicationStageProjection.assessmentResponseAttachment =
        "$assessmentResponseAttachment";
      applicationStageProjection.assessmentSubmittedAt =
        "$assessmentSubmittedAt";
    }
    // resume_review, document_verification: only the common fields (incl. feedback)

    const baseProjection: Record<string, unknown> = {
      status: 1,
      startedAt: 1,
      completedAt: 1,
      application: {
        _id: "$application._id",
        userId: {
          _id: "$user._id",
          name: "$user.name",
          email: "$user.email",
          profilePicture: "$user.profilePicture",
        },
        resumeUrl: "$application.resumeUrl",
        resume: "$application.resume",
        coverLetter: "$application.coverLetter",
        status: "$application.status",
        appliedAt: "$application.appliedAt",
        currentStageId: "$application.currentStageId",
      },
      applicationStage: applicationStageProjection, // replaces applicationStageId
    };

    dataStages.push({ $project: baseProjection });

    pipeline.push({
      $facet: {
        data: dataStages as PipelineStage.FacetPipelineStage[],
        totalCount: [{ $count: "count" }],
      },
    });

    const result = await JobApplicationStageModel.aggregate(pipeline);
    return {
      data: result[0]?.data ?? [],
      total: result[0]?.totalCount?.[0]?.count ?? 0,
    };
  }
}
