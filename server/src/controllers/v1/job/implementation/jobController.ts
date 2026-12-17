import { Response, NextFunction } from "express";
import { AuthRequest } from "../../../../middlewares/auth.middleware";
import { IJobController } from "../interface/IJobController";
import { ResponseHandler } from "../../../../utils/responseHandler";
import { JOB_MESSAGES } from "../../../../constants/messages/jobs";
import { inject } from "inversify";
import { TYPES } from "../../../../dependency-injection/types";
import { IJobService } from "../../../../services/v1/job/interface/IJobService";
import { APPLICATION_MESSAGES } from "../../../../constants/messages/application/application";
import { DOCUMENT_VERIFICATION_MESSAGES } from "../../../../constants/messages/docVer";
import { AuthUser } from "../../../../types/AuthUser";

const toArray = (v: unknown): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v.map(String) : [String(v)];

const toNumber = (v: unknown): number | undefined =>
  v !== undefined && v !== "" && !Number.isNaN(Number(v))
    ? Number(v)
    : undefined;

export class JobController implements IJobController {
  constructor(@inject(TYPES.JobService) private _jobService: IJobService) {}
  //* get jobs
  async getJobs(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const filters = {
        jobType: toArray(req.query.jobType),
        category: toArray(req.query.category),
        workMode: toArray(req.query.workMode),
        latitude: toNumber(req.query.latitude),
        longitude: toNumber(req.query.longitude),
        radius: toNumber(req.query.radius),
        location: req.query.location as string | undefined,
        salaryMin: req.query.salaryMin as string | undefined,
        experienceMax: req.query.experienceMax as string | undefined,
        search: req.query.search as string | undefined,
        isActive: req.query.status as string | undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 10,
        createdBy: req.query.createdBy as string | undefined,
      };
      const user = req?.user as AuthUser;

      const result = await this._jobService.getJobs(filters, user);
      ResponseHandler.success(res, JOB_MESSAGES.JOBS_FETCHED, result);
    } catch (error) {
      next(error);
    }
  }
  //* get job by id
  async getJob(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const jobId = req.params.id as string;
      const user = req.user as AuthUser;
      const result = await this._jobService.getJob(jobId, user);
      ResponseHandler.success(res, JOB_MESSAGES.JOB_FETCHED, result);
    } catch (error) {
      console.log(error);
      next(error);
    }
  }
  //* update status
  async updateStatus(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const jobId = req.params.id as string;
      const status = req.body.status;
      await this._jobService.updateStatus(jobId, status);
      ResponseHandler.success(res, JOB_MESSAGES.JOB_UPDATED);
    } catch (error) {
      next(error);
    }
  }
  //* apply job
  async applyJob(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const userId = req.user?.userId as string;
      const jobId = req.params.jobId as string;
      const { resumeId, resumeUrl, coverLetter } = req.body;
      const result = await this._jobService.applyJob(
        userId,
        jobId,
        { resumeId, resumeUrl, coverLetter },
        req.file,
      );
      ResponseHandler.success(res, JOB_MESSAGES.JOB_APPLIED_SUCCESS, result);
    } catch (error) {
      next(error);
    }
  }
  //* get a job with full datails
  async getJobDetails(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const jobId = req.params.jobId as string;
      const data = await this._jobService.getJobWithDetails(jobId);
      ResponseHandler.success(res, JOB_MESSAGES.JOB_FETCHED, data);
    } catch (error) {
      next(error);
    }
  }
  //* get candidates in each stages of the job
  async getStageCandidates(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const jobId = req.params.jobId as string;
      const stageId = req.params.stageId as string;
      const { search, status, page = "1", limit = "6" } = req.query;

      const data = await this._jobService.getStageCandidates(jobId, stageId, {
        search: search as string | undefined,
        status: status as string | undefined,
        page: Number(page),
        limit: Number(limit),
      });

      ResponseHandler.success(res, JOB_MESSAGES.STAGE_CANDIDATES_FETCHED, data);
    } catch (error) {
      next(error);
    }
  }
  //* add assesement stage task
  async addAssesmentTask(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const jobId = req.params.jobId as string;
      const stageId = req.params.stageId as string;
      const description = req.body.description;
      const file = req.file;

      const data = await this._jobService.addAssesmentTask(
        jobId,
        stageId,
        description,
        file,
      );

      ResponseHandler.success(
        res,
        JOB_MESSAGES.ASSESMENT_TASK_ADDED_SUCCESSFULLY,
        data,
      );
    } catch (error) {
      next(error);
    }
  }
  //* is applied
  async applicationStatus(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const jobId = req.params.jobId as string;
      const userId = req.user?.userId as string;

      const data = await this._jobService.applicationStatus(jobId, userId);

      ResponseHandler.success(
        res,
        APPLICATION_MESSAGES.APPLICATION_STATUS,
        data,
      );
    } catch (error) {
      next(error);
    }
  }
  //* set description for documets verificaion
  async setDocVerDescription(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const userId = req.user?.userId as string;
      const { jobStageId } = req.params;
      const description = req?.body?.description || undefined;

      const saved = await this._jobService.setDocVerDescription(
        userId as string,
        jobStageId as string,
        description,
      );

      ResponseHandler.success(
        res,
        DOCUMENT_VERIFICATION_MESSAGES.DESCRIPTION_SAVED,
        {
          documentVerificationDescription: saved,
        },
      );
    } catch (error) {
      next(error);
    }
  }
  //* update job status
  async updateJobStatus(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { jobId } = req.params;
      const { status } = req.body;
      const userId = req.user?.userId as string;
      const result = await this._jobService.updateJobStatus(
        jobId as string,
        status,
        userId,
      );

      ResponseHandler.success(res, JOB_MESSAGES.JOB_STATUS_UPDATED, result);
    } catch (error) {
      next(error);
    }
  }
}
