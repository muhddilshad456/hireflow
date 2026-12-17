import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import type { StageComponentProps } from "../StageRenderer";
import {
  addOrEditAssessmentResponse,
  getJobStageDetails,
} from "../../services/applicatioServices";
import { getAssessmentResponseFileUrl } from "../../../../shared/services/applicationService";

interface JobStageData {
  assessmentTaskDescription?: string;
  assessmentTaskAttachmentUrl?: string;
}

interface ApplicationStageData {
  status: "IN_PROGRESS" | "PASSED" | "FAILED";
  assessmentResponseText?: string;
  assessmentResponseAttachment?: { name: string }; // new private uploads
  assessmentResponseAttachmentUrl?: string; // legacy public uploads
  assessmentSubmittedAt?: string;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // must match the backend assessmentUpload limit

export function AssessmentStage({ stage, application }: StageComponentProps) {
  const applicationId = application.applicationId;
  const jobStageId = stage.id;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [jobStage, setJobStage] = useState<JobStageData | null>(null);
  const [applicationStage, setApplicationStage] =
    useState<ApplicationStageData | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [openingFile, setOpeningFile] = useState(false);

  const fetchDetails = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await getJobStageDetails(applicationId, jobStageId);
      setJobStage(res.data.jobStage);
      setApplicationStage(res.data.applicationStage);
      setText(res.data.applicationStage?.assessmentResponseText ?? "");
    } catch (err) {
      setLoadError("Failed to load assessment details. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId, jobStageId, application]);

  const isLocked =
    applicationStage?.status === "PASSED" ||
    applicationStage?.status === "FAILED";

  const hasAttachment =
    !!applicationStage?.assessmentResponseAttachment ||
    !!applicationStage?.assessmentResponseAttachmentUrl;

  const hasResponse =
    !!applicationStage?.assessmentResponseText || hasAttachment;

  const attachmentLabel =
    applicationStage?.assessmentResponseAttachment?.name ?? "uploaded file";

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    if (picked && picked.size > MAX_FILE_SIZE) {
      setFormError("File is too large (max 10 MB).");
      e.target.value = "";
      return;
    }
    setFormError(null);
    setFile(picked);
  };

  const handleViewFile = async () => {
    if (openingFile) return;
    setOpeningFile(true);

    // open the tab inside the click so popup blockers allow it, then point it at the signed link
    const win = window.open("", "_blank");
    try {
      const res = await getAssessmentResponseFileUrl(applicationId, jobStageId);
      if (win) win.location.href = res.data.url;
    } catch (err: any) {
      win?.close();
      toast.error(err?.response?.data?.message ?? "Couldn't open the file.");
    } finally {
      setOpeningFile(false);
    }
  };

  const handleSubmit = async () => {
    if (!text.trim() && !file && !hasAttachment) {
      setFormError("Please add a text response or upload a file.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const formData = new FormData();
      if (text.trim()) formData.append("text", text.trim());
      if (file) formData.append("file", file);

      await addOrEditAssessmentResponse(applicationId, jobStageId, formData);
      setIsEditing(false);
      setFile(null);
      await fetchDetails();
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message ??
          "Failed to save your response. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-orange-200 p-5">
      <h3 className="text-sm font-bold text-slate-900">{stage.label}</h3>

      {loading && (
        <p className="mt-2 text-[13px] text-slate-500">
          Loading assessment details...
        </p>
      )}

      {!loading && loadError && (
        <p className="mt-2 text-[13px] text-red-500">{loadError}</p>
      )}

      {!loading && !loadError && (
        <>
          {/* Task section */}
          {!jobStage?.assessmentTaskDescription ? (
            <p className="mt-2 text-[13px] text-slate-500">
              The recruiter hasn't added an assessment task for this stage yet.
              Please check back later.
            </p>
          ) : (
            <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
              <p className="text-[13px] font-semibold text-blue-700">Task</p>
              <p className="mt-1 text-[13px] text-slate-600 whitespace-pre-wrap">
                {jobStage.assessmentTaskDescription}
              </p>
              {jobStage.assessmentTaskAttachmentUrl && (
                <a
                  href={jobStage.assessmentTaskAttachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-[13px] font-medium text-blue-600 hover:underline"
                >
                  View task attachment
                </a>
              )}
            </div>
          )}

          {/* Response section — only relevant once a task exists */}
          {jobStage?.assessmentTaskDescription && (
            <div className="mt-4">
              {isLocked && (
                <p className="text-[13px] text-slate-500">
                  This stage has already been reviewed by the recruiter. You can
                  no longer add or change your response.
                </p>
              )}

              {!isLocked && !isEditing && (
                <>
                  {hasResponse ? (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                      <p className="text-[13px] font-semibold text-emerald-700">
                        Your response
                      </p>
                      {applicationStage?.assessmentResponseText && (
                        <p className="mt-1 text-[13px] text-slate-600 whitespace-pre-wrap">
                          {applicationStage.assessmentResponseText}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-3">
                        {hasAttachment && (
                          <button
                            type="button"
                            onClick={handleViewFile}
                            disabled={openingFile}
                            className="inline-block text-[13px] font-medium text-emerald-700 hover:underline disabled:opacity-60"
                          >
                            {openingFile
                              ? "Opening..."
                              : `View ${attachmentLabel}`}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsEditing(true)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit response
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="text-[13px] text-slate-500">
                        You haven't submitted a response for this task yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="mt-2 rounded-lg bg-slate-900 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-slate-800"
                      >
                        Add response
                      </button>
                    </div>
                  )}
                </>
              )}

              {!isLocked && isEditing && (
                <div className="rounded-xl border border-slate-100 p-4">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write your response here..."
                    rows={5}
                    className="w-full rounded-lg border border-slate-200 p-3 text-[13px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-400"
                  />

                  <input
                    type="file"
                    onChange={handleFilePick}
                    className="mt-3 text-[13px] text-slate-600"
                  />

                  {hasAttachment && !file && (
                    <p className="mt-1 text-[12px] text-slate-400">
                      Leave empty to keep your previously uploaded file.
                    </p>
                  )}

                  {formError && (
                    <p className="mt-2 text-[13px] text-red-500">{formError}</p>
                  )}

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmit}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {submitting ? "Saving..." : "Save response"}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setIsEditing(false);
                        setFile(null);
                        setFormError(null);
                        setText(applicationStage?.assessmentResponseText ?? "");
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
