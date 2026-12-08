import { X, ExternalLink, Image as ImageIcon } from "lucide-react";

interface ScreenshotModalProps {
  jobId: string;
  siteId: string;
  siteName: string;
  onClose: () => void;
}

export default function ScreenshotModal({
  jobId,
  siteId,
  siteName,
  onClose,
}: ScreenshotModalProps) {
  const apiBaseUrl =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  const screenshotUrl =
    `${apiBaseUrl}/automation/${encodeURIComponent(jobId)}` +
    `/screenshots/${encodeURIComponent(siteId)}`;

  return (
    <div className="screenshot-modal-overlay" onClick={onClose}>
      <div
        className="screenshot-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="screenshot-modal-header">
          <div>
            <div className="screenshot-modal-title">
              <ImageIcon size={19} />
              <h3>{siteName} Screenshot</h3>
            </div>
            <p>Playwright browser capture</p>
          </div>

          <div className="screenshot-modal-actions">
            <a
              href={screenshotUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open screenshot in new tab"
            >
              <ExternalLink size={18} />
            </a>

            <button onClick={onClose} title="Close preview">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="screenshot-modal-content">
          <img
            src={screenshotUrl}
            alt={`${siteName} automation screenshot`}
          />
        </div>
      </div>
    </div>
  );
}