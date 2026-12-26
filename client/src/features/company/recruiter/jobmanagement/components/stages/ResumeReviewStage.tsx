import { useOutletContext } from "react-router-dom";
import {
  CheckCircle2,
  FileText,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import type { JobLayoutOutletContext } from "../../pages/JobDetailsLayout";
import { CandidateChatButton } from "./CandidateChatButton";
import type { StageDetail } from "../StageRenderer";
import { updateJobApplicationStage } from "../../services/jobServices";
import toast from "react-hot-toast";
import { ApplicationStatusBadge } from "../../../shared/components/ApplicationStatusBadge";
import { getApplicationResumeUrl } from "../../../../../shared/services/applicationService";

interface StageComponentProps {
  stage: StageDetail;
}

const toTitleCase = (raw: string) =>
  raw
    .replace(/[_-]/g, " ")
    .trim()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

export function ResumeReviewStage({ stage }: StageComponentProps) {
  const { refetchJob } = useOutletContext<JobLayoutOutletContext>();

  if (stage.candidates.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-100 p-5 text-center text-[13px] text-slate-500">
        No applications in this stage yet.
      </div>
    );
  }

  const handleViewCV = async (applicationId?: string) => {
    if (!applicationId) return;

    const win = window.open("", "_blank");
    try {
      const result = await getApplicationResumeUrl(applicationId);
      if (win) win.location.href = result.data.url;
    } catch (err: any) {
      win?.close();
      toast.error(err?.response?.data?.message ?? "Couldn't open the resume.");
    }
  };

  const handleAccept = async (applicationStageId: string | null) => {
    if (!applicationStageId) return;
    try {
      await updateJobApplicationStage(applicationStageId, "PASSED");
      toast.success("Candidate Moved To Next Round.");
      await refetchJob();
    } catch (err: any) {
      toast.error(err?.response?.data?.message);
      console.log(err.response);
    }
  };

  const handleReject = async (applicationStageId: string | null) => {
    if (!applicationStageId) return;
    try {
      await updateJobApplicationStage(applicationStageId, "FAILED");
      toast.success("Candidate CV Rejected.");
      await refetchJob();
    } catch (err: any) {
      toast.error(err?.response?.data?.message);
      console.log(err.response);
    }
  };

  return (
    <>
      <h3 className="text-sm font-semibold text-gray-900">
        {toTitleCase(stage.name)}
      </h3>

      <div className="mt-2">
        {stage.candidates.map((c) => {
          if (!c.application) {
            return null;
          }
          const name = c.application?.userId?.name ?? "Unknown candidate";
          return (
            <div
              key={c?.applicationStage?._id}
              className="border-b border-gray-100 py-6 last:border-b-0"
            >
              <div className="mb-4 flex justify-end">
                <ApplicationStatusBadge status={c.application.status} />
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-gray-900">
                    {name}
                  </h3>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Applied{" "}
                    {c.application?.appliedAt
                      ? new Date(c.application.appliedAt).toLocaleDateString(
                          "en-IN",
                        )
                      : "—"}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => handleViewCV(c?.application?._id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                      <FileText className="h-3.5 w-3.5" /> View CV
                    </button>
                    <CandidateChatButton applicationId={c?.application?._id} />
                  </div>

                  {c?.applicationStage?.status == "IN_PROGRESS" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() =>
                          handleAccept(c?.applicationStage?._id ?? null)
                        }
                        className="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600"
                      >
                        Accept CV
                      </button>
                      <button
                        onClick={() =>
                          handleReject(c?.applicationStage?._id ?? null)
                        }
                        className="rounded-full bg-gray-100 px-4 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-200"
                      >
                        Reject CV
                      </button>
                    </div>
                  )}
                  {c?.applicationStage?.status === "PASSED" && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      CV Accepted
                    </div>
                  )}

                  {c?.applicationStage?.status === "FAILED" && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">
                      <XCircle className="h-4 w-4" />
                      CV Rejected
                    </div>
                  )}
                </div>

                <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-xl bg-orange-100">
                  {c.application?.userId?.profilePicture ? (
                    <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-xl bg-orange-100 overflow-hidden">
                      {c.application?.userId?.profilePicture ? (
                        <img
                          src={c.application.userId.profilePicture}
                          alt="Candidate profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserIcon
                          className="h-8 w-8 text-gray-400"
                          strokeWidth={1.5}
                        />
                      )}
                    </div>
                  ) : (
                    <UserIcon
                      className="h-8 w-8 text-gray-400"
                      strokeWidth={1.5}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
