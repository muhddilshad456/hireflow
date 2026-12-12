// profileValidators.ts
// Every validator returns an error string (or an errors object for forms), or null/{} when valid.

export type FieldErrors = Record<string, string>;
export const hasErrors = (e: FieldErrors) => Object.keys(e).length > 0;

const CURRENT_YEAR = new Date().getFullYear();

// ─── Files ───────────────────────────────────────────────────────────────────
export const IMAGE_MAX_MB = 2;
export const RESUME_MAX_MB = 5;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const RESUME_EXT = [".pdf", ".doc", ".docx"];

export const validateImageFile = (file: File): string | null => {
  if (!IMAGE_TYPES.includes(file.type))
    return "Only JPG, PNG or WEBP images are allowed.";
  if (file.size > IMAGE_MAX_MB * 1024 * 1024)
    return `Image must be smaller than ${IMAGE_MAX_MB} MB.`;
  return null;
};

export const validateResumeFile = (file: File): string | null => {
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!RESUME_TYPES.includes(file.type) || !RESUME_EXT.includes(ext))
    return "Only PDF, DOC or DOCX files are allowed.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > RESUME_MAX_MB * 1024 * 1024)
    return `Resume must be smaller than ${RESUME_MAX_MB} MB.`;
  return null;
};

// ─── Single fields ───────────────────────────────────────────────────────────
export const validateName = (name: string): string | null => {
  const t = name.trim();
  if (!t) return "Name is required";
  if (t.length < 2) return "Name must contain at least 2 characters";
  if (t.length > 50) return "Name cannot exceed 50 characters";
  const re = /^[\p{L}\p{M}][\p{L}\p{M}0-9]*(?:[ _'-][\p{L}\p{M}0-9]+)*$/u;
  return re.test(t) ? null : "Please enter a valid name";
};

export const validateEmail = (
  email: string,
  current?: string,
): string | null => {
  const t = email.trim();
  if (!t) return "Email is required.";
  if (t.length > 254) return "Email is too long.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t))
    return "Please enter a valid email address.";
  if (current && t.toLowerCase() === current.toLowerCase())
    return "New email must be different from your current email.";
  return null;
};

export const validatePassword = (pw: string): string | null => {
  if (!pw) return "Password is required.";
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (pw.length > 64) return "Password cannot exceed 64 characters.";
  if (!/[a-z]/.test(pw)) return "Password needs a lowercase letter.";
  if (!/[A-Z]/.test(pw)) return "Password needs an uppercase letter.";
  if (!/\d/.test(pw)) return "Password needs a number.";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Password needs a special character.";
  if (/\s/.test(pw)) return "Password cannot contain spaces.";
  return null;
};

// Indian mobile numbers; accepts optional +91 / 0 prefix, spaces and dashes
export const validatePhone = (phone: string): string | null => {
  const t = phone.trim();
  if (!t) return "Phone number is required.";
  const digits = t.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(digits))
    return "Enter a valid 10-digit mobile number.";
  return null;
};

export const validateSummary = (s: string): string | null => {
  const t = s.trim();
  if (!t) return "Summary is required.";
  if (t.length < 20) return "Summary must be at least 20 characters.";
  if (t.length > 1000) return "Summary cannot exceed 1000 characters.";
  return null;
};

export const validateSkill = (
  skill: string,
  existing: string[] = [],
): string | null => {
  const t = skill.trim();
  if (!t) return "Skill is required.";
  if (t.length > 40) return "Skill cannot exceed 40 characters.";
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .+#&/_-]*$/u.test(t))
    return "Skill contains invalid characters.";
  if (existing.some((s) => s.toLowerCase() === t.toLowerCase()))
    return "You have already added this skill.";
  return null;
};

export const validateLocation = (
  name: string,
  coordsSelected: boolean,
): string | null => {
  if (!name.trim()) return "Location is required.";
  if (!coordsSelected) return "Please pick a location from the suggestions.";
  return null;
};

export const validateResumeTitle = (t: string): string | null => {
  const v = t.trim();
  if (!v) return "Resume title is required.";
  if (v.length < 3) return "Title must be at least 3 characters.";
  if (v.length > 100) return "Title cannot exceed 100 characters.";
  return null;
};

// ─── Forms ───────────────────────────────────────────────────────────────────
export const validateEducation = (e: {
  degree: string;
  fieldOfStudy: string;
  institution: string;
  graduationYear: string;
}): FieldErrors => {
  const errs: FieldErrors = {};
  const check = (key: keyof typeof e, label: string) => {
    const v = e[key].trim();
    if (!v) errs[key] = `${label} is required.`;
    else if (v.length < 2) errs[key] = `${label} is too short.`;
    else if (v.length > 100)
      errs[key] = `${label} cannot exceed 100 characters.`;
  };
  check("degree", "Degree");
  check("fieldOfStudy", "Field of study");
  check("institution", "Institution");

  const y = e.graduationYear.trim();
  if (!y) errs.graduationYear = "Graduation year is required.";
  else if (
    !/^\d{4}$/.test(y) ||
    Number(y) < 1950 ||
    Number(y) > CURRENT_YEAR + 6
  )
    errs.graduationYear = `Enter a year between 1950 and ${CURRENT_YEAR + 6}.`;
  return errs;
};

export const validateExperience = (e: {
  title: string;
  company: string;
  years: string;
  description?: string;
}): FieldErrors => {
  const errs: FieldErrors = {};
  const title = e.title.trim();
  const company = e.company.trim();
  if (!title) errs.title = "Job title is required.";
  else if (title.length > 100)
    errs.title = "Job title cannot exceed 100 characters.";
  if (!company) errs.company = "Company is required.";
  else if (company.length > 100)
    errs.company = "Company cannot exceed 100 characters.";

  const y = e.years.trim();
  if (!y) errs.years = "Years of experience is required.";
  else if (isNaN(Number(y)) || Number(y) < 0 || Number(y) > 60)
    errs.years = "Enter a number between 0 and 60.";

  if ((e.description ?? "").trim().length > 1000)
    errs.description = "Description cannot exceed 1000 characters.";
  return errs;
};

export const validateJobPreference = (j: {
  role: string;
  location: { name: string; latitude: number | null; longitude: number | null };
  expectedSalary?: number;
}): FieldErrors => {
  const errs: FieldErrors = {};
  const role = j.role.trim();
  if (!role) errs.role = "Preferred role is required.";
  else if (role.length < 2 || role.length > 100)
    errs.role = "Role must be 2–100 characters.";

  if (!j.location.name.trim()) errs.location = "Location is required.";
  else if (j.location.latitude == null || j.location.longitude == null)
    errs.location = "Please pick a location from the suggestions.";

  if (j.expectedSalary != null) {
    if (!Number.isFinite(j.expectedSalary) || j.expectedSalary < 0)
      errs.expectedSalary = "Salary cannot be negative.";
    else if (j.expectedSalary > 100000000)
      errs.expectedSalary = "Salary value is too large.";
  }
  return errs;
};

export const validateCoverLetter = (c: {
  title: string;
  content: string;
}): FieldErrors => {
  const errs: FieldErrors = {};
  const title = c.title.trim();
  const content = c.content.trim();
  if (!title) errs.title = "Title is required.";
  else if (title.length < 3)
    errs.title = "Title must be at least 3 characters.";
  else if (title.length > 100)
    errs.title = "Title cannot exceed 100 characters.";

  if (!content) errs.content = "Content is required.";
  else if (content.length < 50)
    errs.content = "Content must be at least 50 characters.";
  else if (content.length > 3000)
    errs.content = "Content cannot exceed 3000 characters.";
  return errs;
};
