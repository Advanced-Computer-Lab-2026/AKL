import { Download } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { downloadTranscriptPdf, type HistoryTarget } from "../api";

/** Hands a downloaded file to the browser's "save" flow. */
function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the browser a moment to start the download before freeing the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface DownloadTranscriptButtonProps {
  target: HistoryTarget;
  academicYear: string;
}

/** #56: downloads the PDF the backend generates for the selected year. */
export function DownloadTranscriptButton({
  target,
  academicYear,
}: DownloadTranscriptButtonProps) {
  const { token } = useAuth();
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleClick = async () => {
    setIsDownloading(true);
    setError(null);
    try {
      const { blob, fileName } = await downloadTranscriptPdf(
        target,
        academicYear,
        token,
      );
      saveFile(blob, fileName ?? `transcript-${academicYear}.pdf`);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The PDF couldn't be downloaded. Please try again.",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        size="lg"
        className="h-11"
        disabled={isDownloading}
        aria-busy={isDownloading}
        onClick={handleClick}
      >
        {isDownloading ? <Spinner /> : <Download />}
        {isDownloading ? "Preparing PDF…" : "Download PDF"}
      </Button>
      <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
    </div>
  );
}
