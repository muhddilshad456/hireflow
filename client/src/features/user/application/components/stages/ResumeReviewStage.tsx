import toast from "react-hot-toast";
import { getApplicationResumeUrl } from "../../../../shared/services/applicationService";
import { ResumeCard } from "../ResumeCard";
import type { StageComponentProps } from "../StageRenderer";

export function ResumeReviewStage({ application }: StageComponentProps) {
  console.log("application in resume stage : ", application);
  const { resumeFileName, resumeFileSize, resumeUrl } = application;

  if (!resumeFileName) {
    return (
      <div className="p-4">
        <p className="text-sm text-gray-500">No resume uploaded</p>
      </div>
    );
  }

  const handleViewCV = async () => {
    if (!application.applicationId) return;

    const win = window.open("", "_blank");
    try {
      const result = await getApplicationResumeUrl(application.applicationId);
      if (win) win.location.href = result.data.url;
    } catch (err: any) {
      win?.close();
      toast.error(err?.response?.data?.message ?? "Couldn't open the resume.");
    }
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = resumeUrl;
    link.download = resumeFileName;
    link.click();
  };

  return (
    <ResumeCard
      fileName={resumeFileName}
      fileSize={resumeFileSize}
      onView={handleViewCV}
      onDownload={handleDownload}
    />
  );
}
