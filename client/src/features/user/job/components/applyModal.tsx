import React, { useEffect, useState } from "react";
import { X, FileText, Upload, Check, Loader2 } from "lucide-react";
import { applyJob } from "../services/userJobService";
import { fetchProfile } from "../../../shared/services/profileService";
import toast from "react-hot-toast";

// ---- Types ----

interface ResumeItem {
  _id?: string;
  url?: string;
  title?: string;
  name?: string;
  isDefault?: boolean;
  uploadedAt?: string;
}

interface CoverLetterItem {
  _id?: string;
  title?: string;
  content: string;
}

interface ApplyModalProps {
  isOpen: boolean;
  jobId: string;
  onClose: () => void;
  onRefresh: () => void;
  onApplied?: () => void;
}

// ---- Helpers ----

const MAX_RESUME_SIZE = 5 * 1024 * 1024; // must match the backend resumeUpload limit
const ALLOWED_RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

// a saved resume is identified by its _id; legacy entries without one fall back to the url
const resumeKey = (r: ResumeItem) => r._id ?? r.url ?? "";

export const ApplyModal: React.FC<ApplyModalProps> = ({
  isOpen,
  jobId,
  onClose,
  onRefresh,
  onApplied,
}) => {
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resumes, setResumes] = useState<ResumeItem[]>([]);
  const [coverLetters, setCoverLetters] = useState<CoverLetterItem[]>([]);

  const [selectedResumeKey, setSelectedResumeKey] = useState<string | null>(
    null,
  );
  const [newResumeFile, setNewResumeFile] = useState<File | null>(null);

  const [coverLetterMode, setCoverLetterMode] = useState<
    "select" | "write" | "none"
  >("none");
  const [selectedCoverLetterId, setSelectedCoverLetterId] = useState<
    string | null
  >(null);
  const [customCoverLetter, setCustomCoverLetter] = useState("");

  // Fetch profile resumes + cover letters when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const getProfile = async () => {
      setLoadingProfile(true);
      setError(null);
      try {
        const result = await fetchProfile();
        const profile = result.data.profile;

        // Normalize resumes: backend may return string[] or object[]
        const rawResumes = profile?.resumes ?? [];
        const normalizedResumes: ResumeItem[] = rawResumes.map((r: any) =>
          typeof r === "string"
            ? { url: r, title: "", name: "" }
            : {
                _id: r._id,
                url: r.url,
                title: r.title,
                name: r.name,
                isDefault: r.isDefault,
                uploadedAt: r.uploadedAt,
              },
        );
        setResumes(normalizedResumes);

        const rawCoverLetters = profile?.coverLetters ?? [];
        setCoverLetters(rawCoverLetters);

        if (normalizedResumes.length > 0) {
          setSelectedResumeKey(resumeKey(normalizedResumes[0]));
        }
        if (rawCoverLetters.length > 0) {
          setCoverLetterMode("select");
          setSelectedCoverLetterId(rawCoverLetters[0]._id ?? null);
        } else {
          setCoverLetterMode("write");
        }
      } catch (err: any) {
        console.log(err?.response?.data);
        setError("Failed to load your profile. Please try again.");
      } finally {
        setLoadingProfile(false);
      }
    };

    getProfile();
  }, [isOpen]);

  // Reset state on close so reopening is fresh
  useEffect(() => {
    if (!isOpen) {
      setNewResumeFile(null);
      setCustomCoverLetter("");
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleNewResumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again after removing it
    if (!file) return;

    if (!ALLOWED_RESUME_TYPES.includes(file.type)) {
      setError("Resume must be a PDF, DOC or DOCX file.");
      return;
    }
    if (file.size > MAX_RESUME_SIZE) {
      setError("Resume is too large (max 5 MB).");
      return;
    }

    setError(null);
    setNewResumeFile(file);
    setSelectedResumeKey(null); // uploading a new one takes priority
  };

  const getFinalCoverLetterText = (): string => {
    if (coverLetterMode === "select" && selectedCoverLetterId) {
      const match = coverLetters.find((c) => c._id === selectedCoverLetterId);
      return match?.content ?? "";
    }
    if (coverLetterMode === "write") {
      return customCoverLetter.trim();
    }
    return "";
  };

  const handleSubmit = async () => {
    setError(null);

    const selectedResume = resumes.find(
      (r) => resumeKey(r) === selectedResumeKey,
    );

    if (!newResumeFile && !selectedResume) {
      setError("Please select or upload a resume.");
      return;
    }

    const formData = new FormData();
    formData.append("coverLetter", getFinalCoverLetterText());

    if (newResumeFile) {
      formData.append("resume", newResumeFile); // field name must match resumeUpload.single("resume")
    } else if (selectedResume?._id) {
      formData.append("resumeId", selectedResume._id);
    } else if (selectedResume?.url) {
      formData.append("resumeUrl", selectedResume.url); // legacy public resume without an _id
    }

    try {
      setSubmitting(true);
      await applyJob(jobId, formData);
      toast.success("Application submitted");
      onRefresh();
      onApplied?.();
      onClose();
    } catch (err: any) {
      console.log(err?.response?.data);
      const message =
        err?.response?.data?.message ?? "Failed to submit application.";
      toast.error(message);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="font-display font-semibold text-lg text-gray-900">
            Apply for this job
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {loadingProfile ? (
            <div className="flex items-center justify-center py-10 text-gray-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Loading your profile...</span>
            </div>
          ) : (
            <>
              {/* Resume section */}
              <div className="mb-6">
                <h3 className="text-[14px] font-semibold text-gray-800 mb-3">
                  Select Resume
                </h3>

                {resumes.length > 0 ? (
                  <div className="flex flex-col gap-2 mb-3">
                    {resumes.map((resume) => {
                      const key = resumeKey(resume);
                      const isSelected =
                        selectedResumeKey === key && !newResumeFile;

                      return (
                        <button
                          key={key}
                          onClick={() => {
                            setSelectedResumeKey(key);
                            setNewResumeFile(null);
                          }}
                          className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-lg border text-left transition-colors ${
                            isSelected
                              ? "border-orange-400 bg-orange-50"
                              : "border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-gray-500 shrink-0" />

                            <span className="flex flex-col min-w-0">
                              <span className="text-[13px] font-medium text-gray-800 truncate">
                                {resume.title}
                              </span>

                              <span className="text-[11px] text-gray-400 truncate">
                                {resume.name}
                              </span>
                            </span>
                          </span>

                          {isSelected && (
                            <Check className="w-4 h-4 text-orange-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[13px] text-gray-400 mb-3">
                    No resumes found in your profile.
                  </p>
                )}

                {/* Upload new resume */}
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-gray-300 text-gray-500 text-[13px] cursor-pointer hover:bg-gray-50 transition-colors">
                  <Upload className="w-4 h-4" />

                  {newResumeFile
                    ? newResumeFile.name
                    : "Upload a different resume"}

                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={handleNewResumeChange}
                  />
                </label>
              </div>

              {/* Cover letter section */}
              <div className="mb-2">
                <h3 className="text-[14px] font-semibold text-gray-800 mb-3">
                  Cover Letter
                </h3>

                {coverLetters.length > 0 && (
                  <div className="flex gap-2 mb-3">
                    <button
                      onClick={() => setCoverLetterMode("select")}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
                        coverLetterMode === "select"
                          ? "bg-gray-800 text-white"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      Use saved
                    </button>
                    <button
                      onClick={() => setCoverLetterMode("write")}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
                        coverLetterMode === "write"
                          ? "bg-gray-800 text-white"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      Write new
                    </button>
                  </div>
                )}

                {coverLetterMode === "select" && coverLetters.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {coverLetters.map((cl, idx) => {
                      const id = cl._id ?? String(idx);
                      const isSelected =
                        selectedCoverLetterId === (cl._id ?? id);
                      return (
                        <button
                          key={id}
                          onClick={() => setSelectedCoverLetterId(cl._id ?? id)}
                          className={`text-left px-4 py-2.5 rounded-lg border transition-colors ${
                            isSelected
                              ? "border-orange-400 bg-orange-50"
                              : "border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          <p className="text-[13px] font-medium text-gray-800 mb-1">
                            {cl.title ?? `Cover Letter ${idx + 1}`}
                          </p>
                          <p className="text-[12px] text-gray-500 line-clamp-2">
                            {cl.content}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {coverLetterMode === "write" && (
                  <textarea
                    value={customCoverLetter}
                    onChange={(e) => setCustomCoverLetter(e.target.value)}
                    placeholder="Write a short cover letter for this application..."
                    rows={6}
                    className="w-full text-[13px] text-gray-700 border border-gray-200 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-300 resize-none"
                  />
                )}
              </div>

              {error && (
                <p className="text-[13px] text-red-500 mt-3">{error}</p>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 sticky bottom-0 bg-white">
          <button
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-md text-[13px] font-medium text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || loadingProfile}
            className="px-5 py-2 rounded-md text-[13px] font-semibold bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {submitting ? "Submitting..." : "Submit Application"}
          </button>
        </div>
      </div>
    </div>
  );
};
