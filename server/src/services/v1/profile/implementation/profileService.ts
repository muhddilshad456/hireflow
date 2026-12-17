import { injectable, inject } from "inversify";
import {
  IProfileService,
  UserProfileData,
  UserProfileResponse,
} from "../interface/IProfileService";
import { IUser } from "../../../../models/user.model";
import { TYPES } from "../../../../dependency-injection/types";
import { IUserRepository } from "../../../../repositories/user/interfaces/IUserRepository";
import { IUserProfileRepository } from "../../../../repositories/profile/interface/IUserProfileRepository";
import { BadRequestError } from "../../../../errors/bad-request.error";
import { NotFoundError } from "../../../../errors/not-found.error";
import { Logger } from "pino";
import { USER_MESSAGES } from "../../../../constants/messages/user";
import { PROFILE_MESSAGES } from "../../../../constants/messages/profile";
import { ICloudinaryService } from "../../../cloudinary/interface/ICloudinaryService";
import { UnauthorizedError } from "../../../../errors/unauthorized.error";
import { VALIDATION_MESSAGES } from "../../../../constants/messages/validation";
import { InternalServerError } from "../../../../errors/internal-server.error";
import { CLOUDINARY_MESSAGES } from "../../../../constants/messages/cloudinary";
import { IUserProfile } from "../../../../models/profiles/user.profile.model";
import mongoose, { Types } from "mongoose";
import { ProfileMapper } from "../../../../mapper/profile/profileMapper";
import { ProfileArrayField } from "../../../../constants/profile/profile.constents";
import { UPLOAD_MESSAGES } from "../../../../constants/messages/upload";
import { UploadedAsset } from "../../../../types/cloudinary";

type ResumeItem = IUserProfile["resumes"][number];

@injectable()
export class ProfileService implements IProfileService {
  constructor(
    @inject(TYPES.UserRepository) private _userRepository: IUserRepository,
    @inject(TYPES.UserProfileRepository)
    private _userProfileRepository: IUserProfileRepository,
    @inject(TYPES.CloudinaryService)
    private _cloudinaryService: ICloudinaryService,
    @inject(TYPES.Logger) private _logger: Logger,
  ) {}
  //* helpers
  private withResumeAccess(profile: IUserProfile | null) {
    if (!profile) return null;

    const plain = (
      typeof profile.toObject === "function" ? profile.toObject() : profile
    ) as IUserProfile;

    return {
      ...plain,
      resumes: (plain.resumes ?? []).map(
        (r: ResumeItem): ResumeItem =>
          r.publicId && !r.url
            ? {
                ...r,
                url: this._cloudinaryService.getSignedUrl({
                  publicId: r.publicId,
                  resourceType: r.resourceType,
                  format: r.format ?? r.name.split(".").pop(),
                }),
              }
            : r,
      ),
    };
  }
  //* is profile complete
  private async updateProfileCompletion(userId: string): Promise<void> {
    const [user, profile] = await Promise.all([
      this._userRepository.findById(userId),
      this._userProfileRepository.findOne({ userId }),
    ]);

    if (!user || !profile) return;

    const preference = profile.jobPreference;

    const isCompleted =
      !!user.name?.trim() &&
      !!user.profilePicture &&
      !!profile.phone?.trim() &&
      !!profile.location?.name?.trim() &&
      !!profile.summary?.trim() &&
      profile.skills.length > 0 &&
      !!profile.education?.length &&
      !!preference?.role?.trim() &&
      !!preference?.type &&
      !!preference?.location?.name?.trim() &&
      !!preference?.workMode &&
      profile.resumes.length > 0;

    if (profile.profileCompleted !== isCompleted) {
      await this._userProfileRepository.findOneAndUpdate(
        { userId },
        { $set: { profileCompleted: isCompleted } },
      );
    }
  }
  //* get profile
  async getProfile(userId: string): Promise<UserProfileResponse> {
    if (!userId) {
      this._logger.warn({
        event: USER_MESSAGES.USER_ID_MISSING,
      });
      throw new BadRequestError(USER_MESSAGES.USER_ID_MISSING);
    }

    const user = await this._userRepository.findById(userId);

    if (!user) {
      this._logger.warn({
        userId,
        event: USER_MESSAGES.USER_NOT_FOUND,
      });
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    const profile = await this._userProfileRepository.findOne({ userId });

    this._logger.info({
      userId,
      event: PROFILE_MESSAGES.FETCH_SUCCESS,
    });

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        profilePicture: user.profilePicture,
        role: user.role,
      },
      profile: this.withResumeAccess(profile),
    };
  }
  //* update basic info
  async updateBasicInfo(
    userId: string,
    name?: string,
    file?: Express.Multer.File,
  ): Promise<boolean> {
    if (!userId) {
      this._logger.warn({
        event: "UPDATE_PROFILE_UNAUTHORIZED",
      });
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    // 🔍 2. Find user
    const user = await this._userRepository.findById(userId);

    if (!user) {
      this._logger.warn({
        userId,
        event: USER_MESSAGES.USER_NOT_FOUND,
      });
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    if (!name && !file) {
      this._logger.warn({
        userId,
        event: PROFILE_MESSAGES.REQUIRED_PROFILE_FIELDS,
      });
      throw new BadRequestError(PROFILE_MESSAGES.REQUIRED_PROFILE_FIELDS);
    }

    const updateData: Partial<IUser> = {};

    if (name) {
      updateData.name = name;
    }

    if (file) {
      try {
        const uploaded = await this._cloudinaryService.uploadFile(
          file,
          "profile-picture",
        );
        updateData.profilePicture = uploaded;
      } catch (error) {
        this._logger.error({
          userId,
          event: CLOUDINARY_MESSAGES.UPLOAD_FAILED,
          error,
        });
        throw new InternalServerError(CLOUDINARY_MESSAGES.UPLOAD_FAILED);
      }
    }

    await this._userRepository.update(userId, updateData);

    await this.updateProfileCompletion(userId);

    this._logger.info({
      userId,
      event: PROFILE_MESSAGES.PROFILE_UPDATE_SUCCESS,
    });

    return true;
  }
  //* update basic profile
  async updateBasicProfile(
    userId: string,
    data: Partial<IUserProfile>,
  ): Promise<boolean> {
    if (!userId) {
      this._logger.warn({
        event: "UPDATE_PROFILE_UNAUTHORIZED",
      });
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    if (!data || Object.keys(data).length === 0) {
      this._logger.warn({ event: VALIDATION_MESSAGES.REQUIRED_FIELDS });
      throw new BadRequestError(VALIDATION_MESSAGES.REQUIRED_FIELDS);
    }

    const existingProfile = await this._userProfileRepository.findOne({
      userId,
    });

    if (!existingProfile) {
      const objectId = new mongoose.Types.ObjectId(userId);
      await this._userProfileRepository.create({
        userId: objectId,
        ...data,
      });
    } else {
      await this._userProfileRepository.findOneAndUpdate(
        { userId: userId },
        data,
      );
    }

    await this.updateProfileCompletion(userId);

    this._logger.info({
      event: PROFILE_MESSAGES.PROFILE_UPDATE_SUCCESS,
      userId,
    });

    return true;
  }
  //* add skill
  async addSkill(userId: string, skill: string): Promise<boolean> {
    if (!userId) {
      this._logger.warn({
        event: VALIDATION_MESSAGES.USER_ID_REQUIRED,
      });
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    if (!skill || !skill.trim()) {
      this._logger.warn({
        event: PROFILE_MESSAGES.SKILL_REQUIRED,
        userId,
        message: "Skill is required",
      });
      throw new BadRequestError(PROFILE_MESSAGES.SKILL_REQUIRED);
    }

    const user = await this._userRepository.findById(userId);

    if (!user) {
      this._logger.warn({
        event: USER_MESSAGES.USER_NOT_FOUND,
        userId,
      });
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    const profile = await this._userProfileRepository.findOne({ userId });

    if (!profile) {
      const objectId = new mongoose.Types.ObjectId(userId);
      await this._userProfileRepository.create({
        userId: objectId,
        skills: [],
      });
    }

    await this._userProfileRepository.addToSet({ userId }, "skills", skill);

    await this.updateProfileCompletion(userId);

    this._logger.info({
      event: PROFILE_MESSAGES.PROFILE_UPDATE_SUCCESS,
      userId,
    });

    return true;
  }
  //* remove skill
  async removeSkill(userId: string, skill: string): Promise<boolean> {
    if (!userId) {
      this._logger.warn({
        event: VALIDATION_MESSAGES.USER_ID_REQUIRED,
      });
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    if (!skill || !skill.trim()) {
      this._logger.warn({
        event: PROFILE_MESSAGES.SKILL_REQUIRED,
        userId,
        message: "Skill is required",
      });
      throw new BadRequestError(PROFILE_MESSAGES.SKILL_REQUIRED);
    }

    const user = await this._userRepository.findById(userId);

    if (!user) {
      this._logger.warn({
        event: USER_MESSAGES.USER_NOT_FOUND,
        userId,
      });
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    const profile = await this._userProfileRepository.findOne({ userId });

    if (!profile) {
      this._logger.warn({
        event: PROFILE_MESSAGES.PROFILE_NOT_FOUND,
        userId,
      });
      throw new NotFoundError(PROFILE_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (!profile.skills || !profile.skills.includes(skill)) {
      this._logger.warn({
        event: PROFILE_MESSAGES.SKILL_NOT_FOUND,
        userId,
      });
      throw new NotFoundError(PROFILE_MESSAGES.SKILL_NOT_FOUND);
    }

    await this._userProfileRepository.pullFromArray(
      { userId },
      "skills",
      skill,
    );

    await this.updateProfileCompletion(userId);

    this._logger.info({
      event: PROFILE_MESSAGES.PROFILE_UPDATE_SUCCESS,
      userId,
    });

    return true;
  }
  //* resume
  async addResume(
    userId: string,
    file: Express.Multer.File,
    title: string,
  ): Promise<UserProfileData | null> {
    if (!userId) {
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    const user = await this._userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError(USER_MESSAGES.USER_NOT_FOUND);
    }

    if (!file) {
      throw new BadRequestError(PROFILE_MESSAGES.RESUME_REQUIRED);
    }

    if (!title?.trim()) {
      throw new BadRequestError(PROFILE_MESSAGES.RESUME_TITLE_REQUIRED);
    }

    let uploaded: UploadedAsset;
    try {
      uploaded = await this._cloudinaryService.uploadAttachment(file, "resume");
    } catch (_error) {
      throw new InternalServerError(UPLOAD_MESSAGES.UPLOAD_FAILED);
    }

    const resumeData = ProfileMapper.toResumeEntity(file, uploaded, title);

    let result;
    try {
      const existingProfile = await this._userProfileRepository.findOne({
        userId,
      });
      if (!existingProfile) {
        result = await this._userProfileRepository.create({
          userId: new mongoose.Types.ObjectId(userId),
          resumes: [resumeData],
        });
      } else {
        result = await this._userProfileRepository.findOneAndUpdate(
          { userId },
          { $push: { resumes: resumeData } },
        );
      }
    } catch (error) {
      // don't leave an orphaned private file if the DB write fails
      await this._cloudinaryService
        .deleteFile(
          uploaded.publicId,
          uploaded.resourceType,
          uploaded.deliveryType,
        )
        .catch((e) =>
          this._logger.warn({
            event: "ORPHAN_RESUME_CLEANUP_FAILED",
            error: e,
          }),
        );
      throw error;
    }

    await this.updateProfileCompletion(userId);
    return this.withResumeAccess(result);
  }
  //* delete resume
  async removeResume(userId: string, resumeId: string): Promise<boolean> {
    if (!userId) {
      this._logger.warn({
        event: VALIDATION_MESSAGES.USER_ID_REQUIRED,
      });
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    if (!resumeId) {
      this._logger.warn({
        userId,
        event: VALIDATION_MESSAGES.ID_REQUIRED,
      });
      throw new BadRequestError(VALIDATION_MESSAGES.ID_REQUIRED);
    }

    const profile = await this._userProfileRepository.findOne({ userId });

    if (!profile) {
      this._logger.warn({
        userId,
        event: PROFILE_MESSAGES.PROFILE_NOT_FOUND,
      });
      throw new NotFoundError(PROFILE_MESSAGES.PROFILE_NOT_FOUND);
    }

    const objectResumeId = new mongoose.Types.ObjectId(resumeId);

    await this._userProfileRepository.findOneAndUpdate(
      { userId },
      {
        $pull: {
          resumes: { _id: objectResumeId },
        },
      },
    );

    await this.updateProfileCompletion(userId);

    this._logger.info({
      userId,
      resumeId,
      event: PROFILE_MESSAGES.PROFILE_UPDATE_SUCCESS,
    });

    return true;
  }
  //* profile item
  async addProfileItem(
    userId: string,
    field: ProfileArrayField,
    data: Record<string, unknown>,
  ): Promise<IUserProfile | null> {
    if (!userId) {
      throw new UnauthorizedError("User ID required");
    }

    const user = await this._userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    const entityData = ProfileMapper.toArrayItemEntity(field, data);

    const existingProfile = await this._userProfileRepository.findOne({
      userId,
    });

    let result;

    if (!existingProfile) {
      const objId = new mongoose.Types.ObjectId(userId);
      result = await this._userProfileRepository.create({
        userId: objId,
        [field]: [entityData],
      });
    } else {
      result = await this._userProfileRepository.findOneAndUpdate(
        { userId },
        { $push: { [field]: entityData } },
      );
    }

    await this.updateProfileCompletion(userId);

    return result;
  }
  // edit
  async updateProfileItem(
    userId: string,
    field: ProfileArrayField,
    itemId: string,
    data: Record<string, unknown>,
  ): Promise<IUserProfile | null> {
    if (!userId) {
      throw new UnauthorizedError("User ID required");
    }

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      throw new BadRequestError("Invalid item id");
    }

    const existingProfile = await this._userProfileRepository.findOne({
      userId,
    });
    if (!existingProfile) {
      throw new NotFoundError("Profile not found");
    }

    const itemExists = (
      existingProfile[field] as Array<{ _id?: Types.ObjectId }>
    ).some((item) => item._id?.toString() === itemId);
    if (!itemExists) {
      throw new NotFoundError(`${field} item not found`);
    }

    const updateFields = ProfileMapper.toArrayItemUpdate(field, data);

    if (Object.keys(updateFields).length === 0) {
      throw new BadRequestError("No valid fields provided to update");
    }

    const setPayload: Record<string, unknown> = {};
    for (const key of Object.keys(updateFields)) {
      setPayload[`${field}.$.${key}`] = updateFields[key];
    }

    const result = await this._userProfileRepository.findOneAndUpdate(
      { userId, [`${field}._id`]: itemId },
      { $set: setPayload },
    );

    await this.updateProfileCompletion(userId);

    return result;
  }
  // delete
  async removeProfileItem(
    userId: string,
    field: ProfileArrayField,
    itemId: string,
  ): Promise<boolean> {
    if (!userId) {
      this._logger.warn({
        event: VALIDATION_MESSAGES.USER_ID_REQUIRED,
      });
      throw new UnauthorizedError(VALIDATION_MESSAGES.USER_ID_REQUIRED);
    }

    if (!itemId) {
      this._logger.warn({
        userId,
        event: VALIDATION_MESSAGES.ID_REQUIRED,
      });
      throw new BadRequestError(VALIDATION_MESSAGES.ID_REQUIRED);
    }

    const profile = await this._userProfileRepository.findOne({ userId });

    if (!profile) {
      this._logger.warn({
        userId,
        event: PROFILE_MESSAGES.PROFILE_NOT_FOUND,
      });
      throw new NotFoundError(PROFILE_MESSAGES.PROFILE_NOT_FOUND);
    }

    const objectItemId = new mongoose.Types.ObjectId(itemId);

    await this._userProfileRepository.findOneAndUpdate(
      { userId },
      {
        $pull: {
          [field]: { _id: objectItemId },
        },
      },
    );

    await this.updateProfileCompletion(userId);

    this._logger.info({
      userId,
      field,
      itemId,
      event: PROFILE_MESSAGES.PROFILE_UPDATE_SUCCESS,
    });

    return true;
  }
}
