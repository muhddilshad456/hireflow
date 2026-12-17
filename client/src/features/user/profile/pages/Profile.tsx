import { useState, useRef, useEffect } from "react";
import { fetchProfile } from "../../../shared/services/profileService";
import {
  changeEmail,
  changePasswordApi,
  logoutApi,
} from "../../../shared/services/authService";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  addProfileItem,
  addResumeData,
  addSkill,
  changeBasicInfo,
  changeBasicProfile,
  deleteSkill,
  removeProfileItem,
  updateProfileItem,
} from "../services/profileService";
import { useAppDispatch, useAppSelector } from "../../../../hooks/reduxHooks";
import { logout } from "../../../../redux/slice/authSlice";
import LocationInput from "../../../shared/components/LocationInput";
import { useFCM } from "../../../../context/FCMContext";
import {
  hasErrors,
  validateName,
  validateEmail,
  validatePassword,
  validatePhone,
  validateSummary,
  validateSkill,
  validateLocation,
  validateResumeTitle,
  validateEducation,
  validateExperience,
  validateJobPreference,
  validateCoverLetter,
  validateImageFile,
  validateResumeFile,
  IMAGE_MAX_MB,
  RESUME_MAX_MB,
  type FieldErrors,
} from "../../../shared/utils/profileValidators";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Location {
  name: string;
  latitude: number | null;
  longitude: number | null;
}

type TempProfile = {
  name: string;
  file: File | null;
  preview: string;
};

interface User {
  id: string;
  name: string;
  email: string;
  profilePicture: string;
}

interface Experience {
  id: string;
  title: string;
  company: string;
  years?: number;
  description?: string;
}

type ExperienceFormData = Omit<Experience, "id" | "years"> & {
  years: string;
};

interface JobPreference {
  role: string;
  type: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP";
  location: Location;
  workMode: "ONSITE" | "REMOTE" | "HYBRID";
  expectedSalary?: number;
}

interface Education {
  id: string;
  degree: string;
  fieldOfStudy: string;
  institution: string;
  graduationYear?: number;
}

type EducationFormData = Omit<Education, "id" | "graduationYear"> & {
  graduationYear: string;
};

interface CoverLetter {
  id: string;
  title: string;
  content: string;
}

export interface Profile {
  profilePicture?: string;

  phone?: string;
  location?: Location;
  latitude?: number;
  longitude?: number;
  summary?: string;
  skills: string[];

  education?: {
    id: string;
    degree: string;
    fieldOfStudy: string;
    institution: string;
    graduationYear: number;
  }[];

  experience: {
    id: string;
    title: string;
    company: string;
    years?: number;
    description?: string;
  }[];

  jobPreference?: JobPreference;

  resumes: {
    id: string;
    url: string;
    name: string;
    title: string;
    isDefault: boolean;
    uploadedAt: string;
  }[];

  coverLetters: {
    id: string;
    title: string;
    content: string;
    createdAt: string;
  }[];

  profileCompleted: boolean;
}

const inputCls =
  "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-orange-400";

const emptyJP: Omit<JobPreference, "id"> = {
  role: "",
  type: "FULL_TIME",
  location: { name: "", latitude: null, longitude: null },
  workMode: "ONSITE",
  expectedSalary: 0,
};

const SKILL_SUGGESTIONS = [
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "Express",
  "MongoDB",
  "SQL",
  "Python",
  "Java",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Git",
  "Docker",
  "REST APIs",
  "Redux",
  "Communication",
  "Problem Solving",
  "Teamwork",
];

// ─── Shared UI ────────────────────────────────────────────────────────────────
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            &times;
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ConfirmModal({
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Delete",
  confirmClass = "bg-red-500 hover:bg-red-600",
}: {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  confirmClass?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <p className="text-gray-700 mb-6 text-center">{message}</p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={onCancel}
            className="px-5 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 font-medium"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-5 py-2 rounded-lg text-white font-medium ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function Label({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="text-xs font-semibold text-gray-500 block mb-1">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="text-red-500 text-xs mt-1">{message}</p>
  ) : null;
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 bg-gray-100 text-gray-700 rounded-full px-3 py-1 text-sm font-medium">
      {label}
      <button
        onClick={onRemove}
        className="text-red-400 hover:text-red-600 font-bold leading-none"
      >
        &minus;
      </button>
    </span>
  );
}

function SectionCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white rounded-2xl shadow-sm border border-orange-100 p-5 ${className}`}
    >
      {children}
    </div>
  );
}

function GreenBtn({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs bg-green-500 hover:bg-green-600 text-white font-semibold px-3 py-1 rounded-full transition-colors"
    >
      {children}
    </button>
  );
}

function RedBtn({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs bg-red-500 hover:bg-red-600 text-white font-semibold px-3 py-1 rounded-full transition-colors"
    >
      {children}
    </button>
  );
}

function OrangeBtn({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs bg-orange-500 hover:bg-orange-600 text-white font-semibold px-3 py-1 rounded-full transition-colors"
    >
      {children}
    </button>
  );
}

function PlusBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-7 h-7 rounded-full bg-green-500 hover:bg-green-600 text-white font-bold flex items-center justify-center text-lg leading-none transition-colors"
    >
      +
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export function Profile() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  // Shared field errors for all modal forms
  const [errors, setErrors] = useState<FieldErrors>({});

  // Edit profile
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [tempProfile, setTempProfile] = useState<TempProfile>({
    name: "",
    file: null,
    preview: "",
  });
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Summary
  const [editSummaryOpen, setEditSummaryOpen] = useState(false);
  const [tempSummary, setTempSummary] = useState("");

  // Phone
  const [editPhoneOpen, setEditPhoneOpen] = useState(false);
  const [tempPhone, setTempPhone] = useState("");

  // Location
  const [editLocOpen, setEditLocOpen] = useState(false);
  const [tempLoc, setTempLoc] = useState("");
  const [tempCoordinates, setTempCoordinates] = useState<{
    lat: number;
    lon: number;
  } | null>(null);

  // Skills
  const [addSkillOpen, setAddSkillOpen] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [skillSearch, setSkillSearch] = useState("");
  const [savingSkills, setSavingSkills] = useState(false);

  // Education
  const [addEduOpen, setAddEduOpen] = useState(false);
  const [editEdu, setEditEdu] = useState<Education | null>(null);
  const [deleteEduId, setDeleteEduId] = useState<string | null>(null);
  const [tempEdu, setTempEdu] = useState<Omit<EducationFormData, "id">>({
    degree: "",
    fieldOfStudy: "",
    institution: "",
    graduationYear: "",
  });

  // Job Preferences
  const [editJPOpen, setEditJPOpen] = useState(false);
  const [tempJP, setTempJP] = useState<Omit<JobPreference, "id">>(emptyJP);

  // Experience
  const [addExpOpen, setAddExpOpen] = useState(false);
  const [editExpOpen, setEditExpOpen] = useState<Experience | null>(null);
  const [deleteExpId, setDeleteExpId] = useState<string | null>(null);
  const [tempExp, setTempExp] = useState<Omit<ExperienceFormData, "id">>({
    title: "",
    company: "",
    years: "",
    description: "",
  });

  // Resume
  const [addResumeOpen, setAddResumeOpen] = useState(false);
  const [deleteResumeId, setDeleteResumeId] = useState<string | null>(null);
  const [selectedResumeFile, setSelectedResumeFile] = useState<File | null>(
    null,
  );
  const [resumeTitle, setResumeTitle] = useState("");
  const resumeInputRef = useRef<HTMLInputElement>(null);

  // Cover Letter
  const [addCLOpen, setAddCLOpen] = useState(false);
  const [editCL, setEditCL] = useState<CoverLetter | null>(null);
  const [deleteCLId, setDeleteCLId] = useState<string | null>(null);
  const [tempCL, setTempCL] = useState<{ title: string; content: string }>({
    title: "",
    content: "",
  });

  // Logout
  const [logoutOpen, setLogoutOpen] = useState(false);

  // Change Email
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);
  const [tempEmail, setTempEmail] = useState("");
  const [tempEmailConfirm, setTempEmailConfirm] = useState("");
  const [emailError, setEmailError] = useState("");

  // Change Password
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [tempCurrentPassword, setTempCurrentPassword] = useState("");
  const [tempNewPassword, setTempNewPassword] = useState("");
  const [tempConfirmPassword, setTempConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [skillToDelete, setSkillToDelete] = useState<string | null>(null);
  const [previewResume, setPreviewResume] = useState<
    Profile["resumes"][number] | null
  >(null);
  const [basicProfileError, setBasicProfileError] = useState<string | null>(
    null,
  );

  // Notifications
  const { enableNotifications } = useFCM();
  const [enablingNotifications, setEnablingNotifications] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    typeof Notification !== "undefined" &&
      Notification.permission === "granted",
  );

  const handleEnableNotifications = async () => {
    try {
      setEnablingNotifications(true);
      const token = await enableNotifications();
      if (token) {
        setNotificationsEnabled(true);
        toast.success("Notifications enabled successfully!");
      } else {
        toast.error("Unable to enable notifications.");
      }
    } finally {
      setEnablingNotifications(false);
    }
  };

  const toggleSkill = (s: string) =>
    setSelectedSkills((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
    );

  const addCustomSkill = () => {
    const err = validateSkill(skillSearch, [
      ...(profile?.skills ?? []),
      ...selectedSkills,
    ]);
    if (err) return setErrors({ skill: err });
    setErrors({});
    setSelectedSkills((prev) => [...prev, skillSearch.trim()]);
    setSkillSearch("");
  };

  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id);

  const getProfile = async () => {
    try {
      const result = await fetchProfile();
      console.log("profile : ", result);
      setUser({
        id: result?.data?.user?.id,
        name: result?.data?.user?.name,
        email: result?.data?.user?.email,
        profilePicture: result?.data?.user?.profilePicture,
      });
      const profileData = result?.data?.profile;
      if (profileData) {
        setProfile({
          ...profileData,
          skills: profileData?.skills ?? [],
          experience: (profileData?.experience ?? []).map((exp: any) => ({
            ...exp,
            id: exp._id,
          })),
          education: (profileData?.education ?? []).map((edu: any) => ({
            ...edu,
            id: edu._id,
          })),
          resumes: (profileData?.resumes ?? []).map((res: any) => ({
            ...res,
            id: res._id,
          })),
          coverLetters: (profileData?.coverLetters ?? []).map((cl: any) => ({
            ...cl,
            id: cl._id,
          })),
        });
      } else {
        setProfile(null);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message);
      console.log(error?.response);
    }
  };

  useEffect(() => {
    getProfile();
  }, []);

  // ── Change email ──
  const handleChangeEmail = async () => {
    const err = validateEmail(tempEmail, user?.email);
    if (err) return setEmailError(err);
    if (tempEmail.trim() !== tempEmailConfirm.trim())
      return setEmailError("Emails do not match.");

    try {
      await changeEmail({ newEmail: tempEmail.trim() });
      setChangeEmailOpen(false);
      navigate("/verify-email", { state: { email: tempEmail.trim() } });
    } catch (error: any) {
      console.log(error);
      toast.error(error?.response?.data?.message ?? "Unable to change email.");
    }
  };

  // ── Change password ──
  const handleChangePassword = async () => {
    if (!tempCurrentPassword)
      return setPasswordError("Please enter your current password.");
    const err = validatePassword(tempNewPassword);
    if (err) return setPasswordError(err);
    if (tempNewPassword === tempCurrentPassword)
      return setPasswordError(
        "New password must be different from the current one.",
      );
    if (tempNewPassword !== tempConfirmPassword)
      return setPasswordError("Passwords do not match.");
    try {
      await changePasswordApi({
        currentPassword: tempCurrentPassword,
        newPassword: tempNewPassword,
      });
      toast.success("Password changed successfully.");
      setChangePasswordOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Edit Profile ──
  const openEditProfile = () => {
    setBasicProfileError(null);
    setTempProfile({
      name: user?.name ?? "",
      file: null,
      preview: user?.profilePicture ?? "",
    });
    setEditProfileOpen(true);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allows re-selecting the same file
    if (!file) return;

    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }

    if (tempProfile.preview.startsWith("blob:")) {
      URL.revokeObjectURL(tempProfile.preview);
    }
    setTempProfile((p) => ({
      ...p,
      file,
      preview: URL.createObjectURL(file),
    }));
  };

  const handleProfileChange = async () => {
    const error = validateName(tempProfile.name);
    if (error) {
      setBasicProfileError(error);
      return;
    }
    setBasicProfileError(null);

    const formData = new FormData();
    formData.append("name", tempProfile.name.trim());
    if (tempProfile.file) {
      formData.append("avatar", tempProfile.file);
    }

    try {
      await changeBasicInfo(formData);
      toast.success("Profile edited successfully.");
      getProfile();
      setEditProfileOpen(false);
    } catch (error: any) {
      console.error(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Summary ──
  const openEditSummary = () => {
    setErrors({});
    setTempSummary(profile?.summary ?? "");
    setEditSummaryOpen(true);
  };
  const handleChangeSummery = async () => {
    const err = validateSummary(tempSummary);
    if (err) return setErrors({ summary: err });
    setErrors({});
    try {
      await changeBasicProfile({ summary: tempSummary.trim() });
      toast.success("Summary changed successfully.");
      getProfile();
      setEditSummaryOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Phone ──
  const openEditPhone = () => {
    setErrors({});
    setTempPhone(profile?.phone ?? "");
    setEditPhoneOpen(true);
  };

  const handleChangePhone = async () => {
    const err = validatePhone(tempPhone);
    if (err) return setErrors({ phone: err });
    setErrors({});
    try {
      await changeBasicProfile({ phone: tempPhone.trim() });
      toast.success("Phone changed successfully.");
      getProfile();
      setEditPhoneOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Location ──
  const openEditLocation = () => {
    setErrors({});
    setTempLoc(profile?.location?.name || "");
    setTempCoordinates(
      profile?.location?.latitude != null &&
        profile?.location?.longitude != null
        ? {
            lat: profile.location.latitude,
            lon: profile.location.longitude,
          }
        : null,
    );
    setEditLocOpen(true);
  };

  const handleChangeLoc = async () => {
    const err = validateLocation(tempLoc, !!tempCoordinates);
    if (err) return setErrors({ location: err });
    setErrors({});
    const payload = {
      location: {
        name: tempLoc.trim(),
        latitude: tempCoordinates?.lat ?? null,
        longitude: tempCoordinates?.lon ?? null,
      },
    };
    try {
      await changeBasicProfile(payload);
      toast.success("Location changed successfully.");
      getProfile();
      setEditLocOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Skills ──
  const openAddSkill = () => {
    setErrors({});
    setSelectedSkills([]);
    setSkillSearch("");
    setAddSkillOpen(true);
  };

  const saveSelectedSkills = async () => {
    if (selectedSkills.length === 0)
      return setErrors({ skill: "Select at least one skill." });

    setSavingSkills(true);
    const results = await Promise.allSettled(
      selectedSkills.map((skill) => addSkill({ skill })),
    );
    setSavingSkills(false);

    const failed = selectedSkills.filter(
      (_, i) => results[i].status === "rejected",
    );
    const added = selectedSkills.length - failed.length;

    if (added > 0)
      toast.success(`${added} skill${added > 1 ? "s" : ""} added.`);
    if (failed.length > 0) {
      toast.error(`Could not add: ${failed.join(", ")}`);
      setSelectedSkills(failed); // keep the failed ones so the user can retry
    } else {
      setAddSkillOpen(false);
    }
    getProfile();
  };
  const removeSkill = (s: string) => {
    setSkillToDelete(s);
  };

  const confirmDeleteSkill = async () => {
    if (!skillToDelete) return;
    try {
      await deleteSkill(skillToDelete);
      toast.success("Skill deleted successfully.");
      setSkillToDelete(null);
      getProfile();
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Education ──
  const openAddEdu = () => {
    setErrors({});
    setTempEdu({
      degree: "",
      fieldOfStudy: "",
      institution: "",
      graduationYear: "",
    });
    setEditEdu(null);
    setAddEduOpen(true);
  };

  const openEditEdu = (edu: Education) => {
    setErrors({});
    setEditEdu(edu);
    setTempEdu({
      degree: edu.degree,
      fieldOfStudy: edu.fieldOfStudy,
      institution: edu.institution,
      graduationYear: edu.graduationYear ? String(edu.graduationYear) : "",
    });
  };
  const saveEdu = async () => {
    const errs = validateEducation(tempEdu);
    setErrors(errs);
    if (hasErrors(errs)) return;

    const educationData = {
      degree: tempEdu.degree.trim(),
      fieldOfStudy: tempEdu.fieldOfStudy.trim(),
      institution: tempEdu.institution.trim(),
      graduationYear: Number(tempEdu.graduationYear),
    };

    try {
      if (editEdu) {
        await updateProfileItem("education", editEdu.id, educationData);
        toast.success("Education updated.");
      } else {
        await addProfileItem("education", educationData);
        toast.success("Education added.");
      }
      await getProfile();
      setEditEdu(null);
      setAddEduOpen(false);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Something went wrong");
    }
  };

  const confirmDeleteEdu = async () => {
    if (!deleteEduId) return;
    try {
      await removeProfileItem("education", deleteEduId);
      toast.success("Education deleted successfully.");
      setDeleteEduId(null);
      getProfile();
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Job Preferences ──
  const openEditJP = () => {
    setErrors({});
    setTempJP({
      role: profile?.jobPreference?.role ?? "",
      type: profile?.jobPreference?.type ?? "FULL_TIME",
      location: profile?.jobPreference?.location ?? {
        name: "",
        latitude: null,
        longitude: null,
      },
      workMode: profile?.jobPreference?.workMode ?? "ONSITE",
      expectedSalary: profile?.jobPreference?.expectedSalary ?? 0,
    });
    setEditJPOpen(true);
  };

  const handleChangeJP = async () => {
    const errs = validateJobPreference(tempJP);
    setErrors(errs);
    if (hasErrors(errs)) return;

    try {
      await changeBasicProfile({
        jobPreference: { ...tempJP, role: tempJP.role.trim() },
      });
      toast.success("Job preference changed successfully.");
      getProfile();
      setEditJPOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Experience ──
  const openAddExp = () => {
    setErrors({});
    setTempExp({ title: "", company: "", years: "", description: "" });
    setEditExpOpen(null);
    setAddExpOpen(true);
  };
  const openEditExp = (exp: Experience) => {
    setErrors({});
    setEditExpOpen(exp);
    setTempExp({
      title: exp.title,
      company: exp.company,
      years: exp.years != null ? String(exp.years) : "",
      description: exp.description ?? "",
    });
  };
  const saveExp = async () => {
    const errs = validateExperience(tempExp);
    setErrors(errs);
    if (hasErrors(errs)) return;

    const experienceData: Omit<Experience, "id"> = {
      title: tempExp.title.trim(),
      company: tempExp.company.trim(),
      years: Number(tempExp.years),
      description: tempExp.description?.trim(),
    };

    try {
      if (editExpOpen) {
        await updateProfileItem("experience", editExpOpen.id, experienceData);
        toast.success("Experience updated.");
      } else {
        await addProfileItem("experience", experienceData);
        toast.success("Experience added.");
      }
      getProfile();
      setEditExpOpen(null);
      setAddExpOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message ?? "Something went wrong");
    }
  };
  const confirmDeleteExp = async () => {
    if (!deleteExpId) return;
    try {
      await removeProfileItem("experience", deleteExpId);
      toast.success("Experience deleted successfully.");
      setDeleteExpId(null);
      getProfile();
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Resume ──
  const openAddResume = () => {
    setErrors({});
    setSelectedResumeFile(null);
    setResumeTitle("");
    setAddResumeOpen(true);
  };
  const confirmDeleteResume = async () => {
    if (!deleteResumeId) return;
    try {
      await removeProfileItem("resumes", deleteResumeId);
      toast.success("Resume deleted successfully.");
      setDeleteResumeId(null);
      getProfile();
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };
  const handleResumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const err = validateResumeFile(file);
    if (err) {
      setSelectedResumeFile(null);
      setErrors((p) => ({ ...p, resumeFile: err }));
      return;
    }
    setErrors((p) => ({ ...p, resumeFile: "" }));
    setSelectedResumeFile(file);
  };
  const addResume = async () => {
    const errs: FieldErrors = {};
    const titleErr = validateResumeTitle(resumeTitle);
    if (titleErr) errs.resumeTitle = titleErr;
    if (!selectedResumeFile) errs.resumeFile = "Please select a resume file.";
    setErrors(errs);
    if (hasErrors(errs) || !selectedResumeFile) return;

    const formData = new FormData();
    formData.append("resume", selectedResumeFile);
    formData.append("title", resumeTitle.trim());

    try {
      await addResumeData(formData);
      toast.success("Resume added successfully.");
      setSelectedResumeFile(null);
      setResumeTitle("");
      setAddResumeOpen(false);
      getProfile();
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Cover Letter ──
  const openAddCL = () => {
    setErrors({});
    setTempCL({ title: "", content: "" });
    setEditCL(null);
    setAddCLOpen(true);
  };
  const openEditCL = (cl: CoverLetter) => {
    setErrors({});
    setEditCL(cl);
    setTempCL({ title: cl.title, content: cl.content });
  };
  const saveCL = async () => {
    const errs = validateCoverLetter(tempCL);
    setErrors(errs);
    if (hasErrors(errs)) return;

    const data = { title: tempCL.title.trim(), content: tempCL.content.trim() };

    try {
      if (editCL) {
        await updateProfileItem("coverLetters", editCL.id, data);
        toast.success("Cover letter updated.");
      } else {
        await addProfileItem("coverLetters", data);
        toast.success("Cover letter added.");
      }
      getProfile();
      setEditCL(null);
      setAddCLOpen(false);
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message ?? "Something went wrong");
    }
  };
  const confirmDeleteCL = async () => {
    if (!deleteCLId) return;
    try {
      await removeProfileItem("coverLetters", deleteCLId);
      toast.success("Cover letter deleted successfully.");
      setDeleteCLId(null);
      getProfile();
    } catch (error: any) {
      console.log(error?.response);
      toast.error(error?.response?.data?.message);
    }
  };

  // ── Logout ──
  const handleLogout = async () => {
    if (!userId) return;
    try {
      await logoutApi({ id: userId });
      dispatch(logout());
      toast.success("Logged out");
      navigate("/login");
    } catch (error) {
      console.log(error);
    }
  };

  const avatarLetter = user?.name?.charAt(0)?.toUpperCase();

  // ── Reusable Education / JP form fields ──
  const eduLabels = {
    degree: "Degree",
    fieldOfStudy: "Field of Study",
    institution: "Institution",
    graduationYear: "Graduation Year",
  } as const;

  const EduForm = () => (
    <div className="flex flex-col gap-4">
      {(
        ["degree", "fieldOfStudy", "institution", "graduationYear"] as const
      ).map((field) => (
        <div key={field}>
          <Label required>{eduLabels[field]}</Label>
          <input
            value={tempEdu[field]}
            onChange={(e) =>
              setTempEdu((p) => ({ ...p, [field]: e.target.value }))
            }
            maxLength={field === "graduationYear" ? 4 : 100}
            inputMode={field === "graduationYear" ? "numeric" : undefined}
            className={inputCls}
          />
          <FieldError message={errors[field]} />
        </div>
      ))}
      <button
        onClick={saveEdu}
        className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
      >
        Save
      </button>
    </div>
  );

  const JPForm = () => (
    <div className="flex flex-col gap-4">
      <div>
        <Label required>Preferred Role</Label>
        <input
          value={tempJP.role}
          onChange={(e) => setTempJP((p) => ({ ...p, role: e.target.value }))}
          maxLength={100}
          className={inputCls}
        />
        <FieldError message={errors.role} />
      </div>
      <div>
        <Label required>Type</Label>
        <select
          value={tempJP.type}
          onChange={(e) =>
            setTempJP((p) => ({
              ...p,
              type: e.target.value as JobPreference["type"],
            }))
          }
          className={inputCls}
        >
          {["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <Label required>Location</Label>
        <LocationInput
          value={tempJP.location.name}
          onChange={(value) =>
            setTempJP((prev) => ({
              ...prev,
              location: { name: value, latitude: null, longitude: null },
            }))
          }
          onSelect={(suggestion) =>
            setTempJP((prev) => ({
              ...prev,
              location: {
                name: suggestion.label,
                latitude: suggestion.lat,
                longitude: suggestion.lon,
              },
            }))
          }
          placeholder="Enter preferred job location"
          inputClassName={inputCls}
        />
        <FieldError message={errors.location} />
      </div>
      <div>
        <Label required>Work Mode</Label>
        <select
          value={tempJP.workMode}
          onChange={(e) =>
            setTempJP((p) => ({
              ...p,
              workMode: e.target.value as JobPreference["workMode"],
            }))
          }
          className={inputCls}
        >
          {["ONSITE", "REMOTE", "HYBRID"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <Label>Expected Salary (₹)</Label>
        <input
          type="number"
          min={0}
          value={tempJP.expectedSalary ?? ""}
          onChange={(e) =>
            setTempJP((p) => ({
              ...p,
              expectedSalary: e.target.value
                ? Number(e.target.value)
                : undefined,
            }))
          }
          className={inputCls}
        />
        <FieldError message={errors.expectedSalary} />
      </div>
      <button
        onClick={handleChangeJP}
        className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
      >
        Save
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-orange-50">
      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* Incomplete banner */}
        {!profile?.profileCompleted && (
          <div className="mb-4 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <svg
              className="w-5 h-5 text-amber-500 mt-0.5 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
              />
            </svg>
            <div>
              <p className="text-amber-800 font-semibold text-sm">
                Complete your profile
              </p>
              <p className="text-amber-700 text-xs mt-0.5">
                Only a complete profile can send applications. Add your summary,
                skills, and resume.
              </p>
            </div>
          </div>
        )}

        <h1 className="text-xl font-bold text-gray-800 mb-4">Profile</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* ── Left Column ── */}
          <div className="lg:col-span-2 flex flex-col gap-5">
            {/* Profile Card */}
            <SectionCard>
              <div className="flex items-center gap-4">
                <div className="shrink-0">
                  {user?.profilePicture ? (
                    <img
                      src={user?.profilePicture}
                      alt="avatar"
                      className="w-16 h-16 rounded-full object-cover border-2 border-orange-300"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full border-2 border-orange-400 flex items-center justify-center text-2xl font-bold text-orange-500 bg-orange-50">
                      {avatarLetter}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-lg font-bold text-gray-800 truncate">
                    {user?.name}
                  </p>
                  <p className="text-sm text-orange-500 font-medium truncate">
                    {user?.email}
                  </p>
                  <button
                    onClick={openEditProfile}
                    className="mt-2 text-xs bg-orange-500 hover:bg-orange-600 text-white font-semibold px-4 py-1.5 rounded-full transition-colors"
                  >
                    Edit Profile
                  </button>
                </div>
              </div>
            </SectionCard>

            {/* Notification Preferences */}
            <SectionCard>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-bold text-gray-800">
                    Notification Preferences
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Receive updates about applications, interviews and job
                    activities.
                  </p>
                </div>
                <button
                  onClick={handleEnableNotifications}
                  disabled={notificationsEnabled || enablingNotifications}
                  className="text-xs bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold px-3 py-2 rounded-full transition-colors shrink-0"
                >
                  {enablingNotifications
                    ? "Enabling..."
                    : notificationsEnabled
                      ? "Enabled"
                      : "Enable"}
                </button>
              </div>
            </SectionCard>

            {/* Phone */}
            <SectionCard>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-bold text-gray-800">Phone</h2>
                <div className="flex gap-1.5">
                  <GreenBtn onClick={openEditPhone}>Edit</GreenBtn>
                </div>
              </div>
              {profile?.phone ? (
                <p className="text-sm text-gray-600 leading-relaxed">
                  {profile.phone}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">
                  No phone number added yet. Add one so employers can reach you.
                </p>
              )}
            </SectionCard>

            {/* Location */}
            <SectionCard>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-bold text-gray-800">Location</h2>
                <div className="flex gap-1.5">
                  <GreenBtn onClick={openEditLocation}>Edit</GreenBtn>
                </div>
              </div>
              {profile?.location?.name ? (
                <p className="text-sm text-gray-600 leading-relaxed">
                  {profile.location.name}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">
                  No location added yet. Add one to stand out to employers.
                </p>
              )}
            </SectionCard>

            {/* Summary */}
            <SectionCard>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-bold text-gray-800">Summary</h2>
                <div className="flex gap-1.5">
                  <GreenBtn onClick={openEditSummary}>Edit</GreenBtn>
                </div>
              </div>
              {profile?.summary ? (
                <p className="text-sm text-gray-600 leading-relaxed">
                  {profile.summary}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">
                  No summary added yet. Add one to stand out to employers.
                </p>
              )}
            </SectionCard>

            {/* Skills */}
            <SectionCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Skills</h2>
                <PlusBtn onClick={openAddSkill} />
              </div>
              {!profile?.skills?.length ? (
                <p className="text-sm text-gray-400 italic">
                  No skills added yet. Add your technical and professional
                  skills.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 items-center">
                  {profile.skills.map((s) => (
                    <Chip key={s} label={s} onRemove={() => removeSkill(s)} />
                  ))}
                </div>
              )}
            </SectionCard>

            {/* Education */}
            <SectionCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Education</h2>
                <PlusBtn onClick={openAddEdu} />
              </div>
              {!profile?.education?.length ? (
                <p className="text-sm text-gray-400 italic">
                  No education added yet.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {profile.education.map((edu) => (
                    <div
                      key={edu.id}
                      className="bg-gray-50 rounded-xl p-4 flex gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-800 text-sm">
                          {edu.degree} — {edu.fieldOfStudy}
                        </p>
                        <p className="text-orange-500 text-xs font-medium mt-0.5">
                          {edu.institution}
                        </p>
                        <p className="text-gray-400 text-xs mt-0.5">
                          Graduated {edu.graduationYear}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <GreenBtn onClick={() => openEditEdu(edu)}>
                          Edit
                        </GreenBtn>
                        <RedBtn onClick={() => setDeleteEduId(edu.id)}>
                          Delete
                        </RedBtn>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            {/* Job Preferences */}
            <SectionCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Job Preferences</h2>
                <GreenBtn onClick={openEditJP}>Edit</GreenBtn>
              </div>

              {!profile?.jobPreference ? (
                <p className="text-sm text-gray-400 italic">
                  No job preferences added yet.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="bg-gray-50 rounded-xl p-4 flex gap-3">
                    <div className="flex-1 min-w-0 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                      <div>
                        <p className="text-gray-400 text-xs">Role</p>
                        <p className="text-gray-700 font-medium">
                          {profile.jobPreference.role}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 text-xs">Type</p>
                        <p className="text-gray-700 font-medium">
                          {profile.jobPreference.type}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 text-xs">Location</p>
                        <p className="text-gray-700 font-medium">
                          {profile.jobPreference.location?.name}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 text-xs">Work Mode</p>
                        <p className="text-gray-700 font-medium">
                          {profile.jobPreference.workMode}
                        </p>
                      </div>
                      {profile.jobPreference.expectedSalary ? (
                        <div>
                          <p className="text-gray-400 text-xs">Salary</p>
                          <p className="text-gray-700 font-medium">
                            ₹{profile.jobPreference.expectedSalary}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>

            {/* Experience */}
            <SectionCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Experience</h2>
                <PlusBtn onClick={openAddExp} />
              </div>
              {!profile?.experience?.length ? (
                <p className="text-sm text-gray-400 italic">
                  No experience added yet. Freshers can skip this section.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {profile.experience.map((exp) => (
                    <div
                      key={exp.id}
                      className="bg-gray-50 rounded-xl p-4 flex gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-800 text-sm">
                          {exp.title}
                        </p>
                        <p className="text-orange-500 text-xs font-medium">
                          {exp.company}
                        </p>
                        <p className="text-gray-400 text-xs mt-0.5">
                          {exp.years} {exp.years === 1 ? "year" : "years"}
                        </p>
                        {exp.description && (
                          <p className="text-gray-600 text-xs mt-1.5 leading-relaxed">
                            {exp.description}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <GreenBtn onClick={() => openEditExp(exp)}>
                          Edit
                        </GreenBtn>
                        <RedBtn onClick={() => setDeleteExpId(exp.id)}>
                          Delete
                        </RedBtn>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            {/* Cover Letters */}
            <SectionCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Cover Letters</h2>
                <PlusBtn onClick={openAddCL} />
              </div>
              {!profile?.coverLetters?.length ? (
                <p className="text-sm text-gray-400 italic">
                  No cover letters added yet.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {profile.coverLetters.map((cl) => (
                    <div
                      key={cl.id}
                      className="border border-gray-100 rounded-xl p-4"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-semibold text-gray-800 text-sm">
                          {cl.title}
                        </p>
                        <div className="flex gap-2">
                          <GreenBtn onClick={() => openEditCL(cl)}>
                            Edit
                          </GreenBtn>
                          <RedBtn onClick={() => setDeleteCLId(cl.id)}>
                            Delete
                          </RedBtn>
                        </div>
                      </div>
                      <p className="text-gray-600 text-sm leading-relaxed">
                        {cl.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          {/* ── Right Column ── */}
          <div className="flex flex-col gap-5">
            {/* Account Settings */}
            <div className="bg-orange-400 rounded-2xl p-5 text-white">
              <h2 className="font-bold text-lg mb-4">Account Settings</h2>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => {
                    setTempEmail("");
                    setTempEmailConfirm("");
                    setEmailError("");
                    setChangeEmailOpen(true);
                  }}
                  className="w-full bg-white text-orange-500 font-semibold text-sm rounded-full py-2 hover:bg-orange-50 transition-colors"
                >
                  Change Email
                </button>
                <button
                  onClick={() => {
                    setTempCurrentPassword("");
                    setTempNewPassword("");
                    setTempConfirmPassword("");
                    setPasswordError("");
                    setChangePasswordOpen(true);
                  }}
                  className="w-full bg-white text-orange-500 font-semibold text-sm rounded-full py-2 hover:bg-orange-50 transition-colors"
                >
                  Change Password
                </button>
              </div>
            </div>

            {/* Resume */}
            <SectionCard>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Resume</h2>
                <OrangeBtn onClick={openAddResume}>Add</OrangeBtn>
              </div>

              <div className="flex flex-col gap-2">
                {!profile?.resumes?.length && (
                  <p className="text-sm text-gray-400 italic">
                    No resume uploaded.
                  </p>
                )}

                {profile?.resumes?.map((r) => (
                  <div
                    key={r.id}
                    className="border border-gray-100 rounded-xl p-3 flex items-center gap-3"
                  >
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
                      <svg
                        className="w-4 h-4 text-blue-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a2 2 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">
                        {r.title}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{r.name}</p>
                      {r.isDefault && (
                        <span className="text-xs bg-orange-100 text-orange-600 font-semibold px-2 py-0.5 rounded-full">
                          Default
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 shrink-0 items-end">
                      <button
                        onClick={() => setPreviewResume(r)}
                        className="text-xs text-blue-500 hover:underline font-medium"
                      >
                        Preview
                      </button>
                      <button
                        onClick={() => setDeleteResumeId(r.id)}
                        className="text-xs text-red-500 hover:underline font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* Log Out */}
            <button
              onClick={() => setLogoutOpen(true)}
              className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-2xl transition-colors"
            >
              Log Out
            </button>
          </div>
        </div>
      </main>

      {/* ══════════ MODALS ══════════ */}

      {/* Edit Profile */}
      {editProfileOpen && (
        <Modal title="Edit Profile" onClose={() => setEditProfileOpen(false)}>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center gap-3">
              <div className="relative">
                {tempProfile.preview ? (
                  <img
                    src={tempProfile.preview}
                    alt="avatar"
                    className="w-20 h-20 rounded-full object-cover border-2 border-orange-300"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full border-2 border-orange-400 flex items-center justify-center text-3xl font-bold text-orange-500 bg-orange-50">
                    {(tempProfile.name || user?.name)?.charAt(0)?.toUpperCase()}
                  </div>
                )}
                <button
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-7 h-7 bg-orange-500 rounded-full flex items-center justify-center text-white shadow-md hover:bg-orange-600"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </button>
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <p className="text-xs text-gray-400">
                Click camera icon to change photo (JPG, PNG or WEBP, max{" "}
                {IMAGE_MAX_MB} MB)
              </p>
            </div>
            <div>
              <Label required>Full Name</Label>
              <input
                value={tempProfile.name}
                maxLength={50}
                onChange={(e) =>
                  setTempProfile((p) => ({ ...p, name: e.target.value }))
                }
                className={inputCls}
              />
              <FieldError message={basicProfileError ?? undefined} />
            </div>
            <button
              onClick={handleProfileChange}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              Save Changes
            </button>
          </div>
        </Modal>
      )}

      {/* Summary modal */}
      {editSummaryOpen && (
        <Modal
          title={profile?.summary ? "Edit Summary" : "Add Summary"}
          onClose={() => setEditSummaryOpen(false)}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Summary</Label>
              <textarea
                value={tempSummary}
                onChange={(e) => setTempSummary(e.target.value)}
                rows={5}
                maxLength={1000}
                className={`${inputCls} resize-none`}
                placeholder="Write a short professional summary..."
              />
              <div className="flex justify-between">
                <FieldError message={errors.summary} />
                <p className="text-xs text-gray-400 mt-1 ml-auto">
                  {tempSummary.length}/1000
                </p>
              </div>
            </div>
            <button
              onClick={handleChangeSummery}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              Save
            </button>
          </div>
        </Modal>
      )}

      {/* Edit Phone */}
      {editPhoneOpen && (
        <Modal
          title="Edit Phone"
          onClose={() => {
            setTempPhone("");
            setEditPhoneOpen(false);
          }}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Phone Number</Label>
              <input
                value={tempPhone}
                onChange={(e) => setTempPhone(e.target.value)}
                inputMode="tel"
                maxLength={15}
                className={inputCls}
                placeholder="e.g. 9876543210"
              />
              <FieldError message={errors.phone} />
            </div>
            <button
              onClick={handleChangePhone}
              className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              Save
            </button>
          </div>
        </Modal>
      )}

      {/* Edit Location */}
      {editLocOpen && (
        <Modal
          title="Edit Location"
          onClose={() => {
            setEditLocOpen(false);
            setTempLoc("");
          }}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Location</Label>
              <LocationInput
                value={tempLoc}
                onChange={(value) => {
                  setTempLoc(value);
                  setTempCoordinates(null);
                }}
                onSelect={(suggestion) => {
                  setTempCoordinates({
                    lat: suggestion.lat,
                    lon: suggestion.lon,
                  });
                }}
                placeholder="Enter your location"
                inputClassName={inputCls}
              />
              <FieldError message={errors.location} />
            </div>
            <button
              onClick={handleChangeLoc}
              className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              Save
            </button>
          </div>
        </Modal>
      )}

      {/* Add Skill */}
      {addSkillOpen && (
        <Modal title="Add Skills" onClose={() => setAddSkillOpen(false)}>
          <div className="flex flex-col gap-4">
            {/* Custom skill input */}
            <div>
              <Label>Search or add your own</Label>
              <div className="flex gap-2">
                <input
                  value={skillSearch}
                  onChange={(e) => setSkillSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addCustomSkill()}
                  maxLength={40}
                  placeholder="e.g. GraphQL"
                  className={inputCls}
                />
                <button
                  onClick={addCustomSkill}
                  className="shrink-0 text-xs bg-orange-500 hover:bg-orange-600 text-white font-semibold px-4 rounded-xl"
                >
                  Add
                </button>
              </div>
              <FieldError message={errors.skill} />
            </div>

            {/* Suggestions: click to select / unselect */}
            <div>
              <Label>Suggestions</Label>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                {[...new Set([...SKILL_SUGGESTIONS, ...selectedSkills])]
                  .filter(
                    (s) =>
                      !(profile?.skills ?? []).some(
                        (x) => x.toLowerCase() === s.toLowerCase(),
                      ),
                  )
                  .filter((s) =>
                    s.toLowerCase().includes(skillSearch.toLowerCase()),
                  )
                  .map((s) => {
                    const active = selectedSkills.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSkill(s)}
                        className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${
                          active
                            ? "bg-orange-500 border-orange-500 text-white"
                            : "bg-white border-gray-200 text-gray-600 hover:border-orange-400"
                        }`}
                      >
                        {active ? "✓ " : ""}
                        {s}
                      </button>
                    );
                  })}
              </div>
            </div>

            <button
              onClick={saveSelectedSkills}
              disabled={selectedSkills.length === 0 || savingSkills}
              className="w-full bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              {savingSkills
                ? "Adding..."
                : selectedSkills.length
                  ? `Add ${selectedSkills.length} skill${selectedSkills.length > 1 ? "s" : ""}`
                  : "Select skills to add"}
            </button>
          </div>
        </Modal>
      )}

      {/* Add/Edit Education */}
      {(addEduOpen || editEdu) && (
        <Modal
          title={editEdu ? "Edit Education" : "Add Education"}
          onClose={() => {
            setAddEduOpen(false);
            setEditEdu(null);
          }}
        >
          {EduForm()}
        </Modal>
      )}

      {/* Edit Job Preference */}
      {editJPOpen && (
        <Modal
          title="Edit Job Preference"
          onClose={() => {
            setEditJPOpen(false);
            setTempJP(emptyJP);
          }}
        >
          {JPForm()}
        </Modal>
      )}

      {/* Add/Edit Experience */}
      {(addExpOpen || editExpOpen) && (
        <Modal
          title={addExpOpen ? "Add Experience" : "Edit Experience"}
          onClose={() => {
            setAddExpOpen(false);
            setEditExpOpen(null);
          }}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Job Title</Label>
              <input
                value={tempExp.title}
                onChange={(e) =>
                  setTempExp((p) => ({ ...p, title: e.target.value }))
                }
                maxLength={100}
                className={inputCls}
                placeholder="e.g. Senior Developer"
              />
              <FieldError message={errors.title} />
            </div>
            <div>
              <Label required>Company</Label>
              <input
                value={tempExp.company}
                onChange={(e) =>
                  setTempExp((p) => ({ ...p, company: e.target.value }))
                }
                maxLength={100}
                className={inputCls}
                placeholder="e.g. TechCorp"
              />
              <FieldError message={errors.company} />
            </div>
            <div>
              <Label required>Years</Label>
              <input
                type="number"
                min={0}
                max={60}
                step="0.5"
                value={tempExp.years}
                onChange={(e) =>
                  setTempExp((p) => ({ ...p, years: e.target.value }))
                }
                className={inputCls}
              />
              <FieldError message={errors.years} />
            </div>
            <div>
              <Label>Description (optional)</Label>
              <textarea
                value={tempExp.description}
                onChange={(e) =>
                  setTempExp((p) => ({ ...p, description: e.target.value }))
                }
                rows={3}
                maxLength={1000}
                className={`${inputCls} resize-none`}
                placeholder="Describe your role..."
              />
              <FieldError message={errors.description} />
            </div>
            <button
              onClick={saveExp}
              className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              {addExpOpen ? "Add Experience" : "Save Changes"}
            </button>
          </div>
        </Modal>
      )}

      {/* Add Resume */}
      {addResumeOpen && (
        <Modal
          title="Add Resume"
          onClose={() => {
            setAddResumeOpen(false);
            setSelectedResumeFile(null);
            setResumeTitle("");
          }}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Resume Title</Label>
              <input
                type="text"
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
                placeholder="e.g. MERN Stack Developer Resume"
                maxLength={100}
                className={inputCls}
              />
              <FieldError message={errors.resumeTitle} />
            </div>
            <div>
              <Label required>Resume File</Label>
              <button
                type="button"
                onClick={() => resumeInputRef.current?.click()}
                className="w-full border-2 border-dashed border-orange-200 hover:border-orange-400 rounded-xl p-8 text-center transition-colors group"
              >
                <svg
                  className="w-10 h-10 text-orange-300 group-hover:text-orange-400 mx-auto mb-3 transition-colors"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                {selectedResumeFile ? (
                  <div>
                    <p className="text-sm font-semibold text-orange-600 truncate">
                      {selectedResumeFile.name}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {(selectedResumeFile.size / 1024).toFixed(1)} KB — click
                      to change
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm text-gray-600 font-medium">
                      Click to browse your files
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      PDF, DOC, DOCX up to {RESUME_MAX_MB} MB
                    </p>
                  </div>
                )}
              </button>
              <FieldError message={errors.resumeFile} />
            </div>
            <input
              ref={resumeInputRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={handleResumeFileChange}
            />
            <button
              onClick={addResume}
              disabled={!selectedResumeFile}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-orange-200 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              {selectedResumeFile ? "Upload Resume" : "Select a file first"}
            </button>
          </div>
        </Modal>
      )}

      {/* Add/Edit Cover Letter */}
      {(addCLOpen || editCL) && (
        <Modal
          title={addCLOpen ? "Add Cover Letter" : "Edit Cover Letter"}
          onClose={() => {
            setAddCLOpen(false);
            setEditCL(null);
          }}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Title</Label>
              <input
                value={tempCL.title}
                onChange={(e) =>
                  setTempCL((p) => ({ ...p, title: e.target.value }))
                }
                maxLength={100}
                className={inputCls}
                placeholder="e.g. Software Engineer Application"
              />
              <FieldError message={errors.title} />
            </div>
            <div>
              <Label required>Content</Label>
              <textarea
                value={tempCL.content}
                onChange={(e) =>
                  setTempCL((p) => ({ ...p, content: e.target.value }))
                }
                rows={6}
                maxLength={3000}
                className={`${inputCls} resize-none`}
                placeholder="Write your cover letter..."
              />
              <div className="flex justify-between">
                <FieldError message={errors.content} />
                <p className="text-xs text-gray-400 mt-1 ml-auto">
                  {tempCL.content.length}/3000
                </p>
              </div>
            </div>
            <button
              onClick={saveCL}
              className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              {addCLOpen ? "Add Cover Letter" : "Save Changes"}
            </button>
          </div>
        </Modal>
      )}

      {/* ── Confirmation modals ── */}
      {deleteEduId && (
        <ConfirmModal
          message="Delete this education entry?"
          onConfirm={confirmDeleteEdu}
          onCancel={() => setDeleteEduId(null)}
        />
      )}
      {deleteExpId && (
        <ConfirmModal
          message="Delete this experience entry?"
          onConfirm={confirmDeleteExp}
          onCancel={() => setDeleteExpId(null)}
        />
      )}
      {deleteResumeId && (
        <ConfirmModal
          message="Remove this resume?"
          onConfirm={confirmDeleteResume}
          onCancel={() => setDeleteResumeId(null)}
        />
      )}
      {deleteCLId && (
        <ConfirmModal
          message="Delete this cover letter?"
          onConfirm={confirmDeleteCL}
          onCancel={() => setDeleteCLId(null)}
        />
      )}
      {skillToDelete && (
        <ConfirmModal
          message="Delete this skill?"
          onConfirm={confirmDeleteSkill}
          onCancel={() => setSkillToDelete(null)}
        />
      )}

      {/* Change Email */}
      {changeEmailOpen && (
        <Modal title="Change Email" onClose={() => setChangeEmailOpen(false)}>
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs text-gray-400 mb-3">
                Current email:{" "}
                <span className="font-semibold text-gray-600">
                  {user?.email}
                </span>
              </p>
              <Label required>New Email</Label>
              <input
                type="email"
                value={tempEmail}
                maxLength={254}
                onChange={(e) => {
                  setTempEmail(e.target.value);
                  setEmailError("");
                }}
                className={inputCls}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <Label required>Confirm New Email</Label>
              <input
                type="email"
                value={tempEmailConfirm}
                maxLength={254}
                onChange={(e) => {
                  setTempEmailConfirm(e.target.value);
                  setEmailError("");
                }}
                className={inputCls}
                placeholder="you@example.com"
              />
            </div>
            <FieldError message={emailError} />
            <button
              onClick={handleChangeEmail}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              Update Email
            </button>
          </div>
        </Modal>
      )}

      {/* Change Password */}
      {changePasswordOpen && (
        <Modal
          title="Change Password"
          onClose={() => setChangePasswordOpen(false)}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Label required>Current Password</Label>
              <input
                type="password"
                value={tempCurrentPassword}
                onChange={(e) => {
                  setTempCurrentPassword(e.target.value);
                  setPasswordError("");
                }}
                className={inputCls}
                placeholder="••••••••"
              />
            </div>
            <div>
              <Label required>New Password</Label>
              <input
                type="password"
                value={tempNewPassword}
                maxLength={64}
                onChange={(e) => {
                  setTempNewPassword(e.target.value);
                  setPasswordError("");
                }}
                className={inputCls}
                placeholder="Min. 8 chars, upper, lower, number, symbol"
              />
            </div>
            <div>
              <Label required>Confirm New Password</Label>
              <input
                type="password"
                value={tempConfirmPassword}
                maxLength={64}
                onChange={(e) => {
                  setTempConfirmPassword(e.target.value);
                  setPasswordError("");
                }}
                className={inputCls}
                placeholder="••••••••"
              />
            </div>
            <FieldError message={passwordError} />
            <button
              onClick={handleChangePassword}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              Update Password
            </button>
          </div>
        </Modal>
      )}

      {logoutOpen && (
        <ConfirmModal
          message="Are you sure you want to log out?"
          onConfirm={handleLogout}
          onCancel={() => setLogoutOpen(false)}
          confirmLabel="Log Out"
          confirmClass="bg-red-500 hover:bg-red-600"
        />
      )}

      {previewResume && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h2 className="font-semibold text-gray-800">
                  {previewResume.title}
                </h2>
                <p className="text-xs text-gray-500">{previewResume.name}</p>
              </div>
              <button
                onClick={() => setPreviewResume(null)}
                className="text-gray-500 hover:text-red-500 text-2xl"
              >
                &times;
              </button>
            </div>
            <div className="flex-1 bg-gray-100">
              <iframe
                src={`${previewResume.url}#toolbar=1`}
                title="Resume Preview"
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
