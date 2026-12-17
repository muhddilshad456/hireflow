import { ProfileArrayField } from "../../constants/profile/profile.constents";
import { BadRequestError } from "../../errors/bad-request.error";
import { UploadedAsset } from "../../types/cloudinary";

export class ProfileMapper {
  static toArrayItemEntity(
    field: ProfileArrayField,
    data: Record<string, unknown>,
  ) {
    switch (field) {
      case ProfileArrayField.EDUCATION:
        return this.toEducationEntity(data);
      case ProfileArrayField.EXPERIENCE:
        return this.toExperienceEntity(data);
      case ProfileArrayField.COVER_LETTERS:
        return this.toCoverLetterEntity(data);
      default:
        throw new BadRequestError(`Unsupported field: ${field}`);
    }
  }

  private static toEducationEntity(data: Record<string, unknown>) {
    const { degree, fieldOfStudy, institution, graduationYear } = (data ??
      {}) as {
      degree?: string;
      fieldOfStudy?: string;
      institution?: string;
      graduationYear?: number | string;
    };

    if (!degree || !institution) {
      throw new BadRequestError("Degree and institution are required");
    }

    return {
      degree,
      fieldOfStudy,
      institution,
      graduationYear: graduationYear ? Number(graduationYear) : undefined,
    };
  }

  private static toExperienceEntity(data: Record<string, unknown>) {
    const { title, company, years, description } = (data ?? {}) as {
      title?: string;
      company?: string;
      years?: number | string;
      description?: string;
    };

    if (!title || !company) {
      throw new BadRequestError("Title and company are required");
    }

    return {
      title,
      company,
      years: years !== undefined ? Number(years) : undefined,
      description,
    };
  }

  private static toCoverLetterEntity(data: Record<string, unknown>) {
    const { title, content } = (data ?? {}) as {
      title?: string;
      content?: string;
    };

    if (!title || !content) {
      throw new BadRequestError("Title and content are required");
    }

    return {
      title,
      content,
      createdAt: new Date(),
    };
  }

  static toArrayItemUpdate(
    field: ProfileArrayField,
    data: Record<string, unknown>,
  ) {
    switch (field) {
      case ProfileArrayField.EDUCATION:
        return this.toEducationUpdate(data);
      case ProfileArrayField.EXPERIENCE:
        return this.toExperienceUpdate(data);
      case ProfileArrayField.COVER_LETTERS:
        return this.toCoverLetterUpdate(data);
      default:
        throw new BadRequestError(`Unsupported field: ${field}`);
    }
  }

  private static toEducationUpdate(data: Record<string, unknown>) {
    const allowed = ["degree", "fieldOfStudy", "institution", "graduationYear"];
    const update: Record<string, unknown> = {};

    for (const key of allowed) {
      if (data?.[key] !== undefined) {
        update[key] = key === "graduationYear" ? Number(data[key]) : data[key];
      }
    }
    return update;
  }

  private static toExperienceUpdate(data: Record<string, unknown>) {
    const allowed = ["title", "company", "years", "description"];
    const update: Record<string, unknown> = {};

    for (const key of allowed) {
      if (data?.[key] !== undefined) {
        update[key] = key === "years" ? Number(data[key]) : data[key];
      }
    }
    return update;
  }

  private static toCoverLetterUpdate(data: Record<string, unknown>) {
    const allowed = ["title", "content"];
    const update: Record<string, unknown> = {};

    for (const key of allowed) {
      if (data?.[key] !== undefined) {
        update[key] = data[key];
      }
    }
    return update;
  }

  static toResumeEntity(
    file: Express.Multer.File,
    asset: UploadedAsset,
    title: string,
  ) {
    return {
      name: file.originalname,
      title: title.trim(),
      publicId: asset.publicId,
      resourceType: asset.resourceType,
      format: asset.format,
      deliveryType: asset.deliveryType,
      isDefault: false,
      uploadedAt: new Date(),
    };
  }
}
