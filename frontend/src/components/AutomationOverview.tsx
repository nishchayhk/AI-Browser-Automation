
import { useEffect, useRef, useState } from "react";
import {
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock3,
  RefreshCw,
  Globe,
  ShieldAlert,
  UserRoundCheck,
} from "lucide-react";
import {
  startAutomation,
  getAutomationJob,
} from "../services/automation.service";

type JobStatus =
  | "queued"
  | "processing"
  | "waiting_for_human"
  | "completed"
  | "partially_completed"
  | "failed";

interface HumanAssistance {
  required: boolean;
  provider?: string;
  reason?: string;
  websiteName?: string;
  websiteUrl?: string;
  requestId?: string;
}

interface WebsiteResult {
  siteId: string;
  siteName: string;
  url: string;
  status: "verified" | "partially_verified" | "failed";
  detectedFields: number;
  mappedFields: number;
  filledFields: number;
  verifiedFields: number;
  mismatchedFields: number;
  failedFields: number;
  unmappedFields: number;
  message?: string;
}

interface AutomationJob {
  _id: string;
  status: JobStatus;
  results: WebsiteResult[];
  error?: string;
  startedAt?: string;
  completedAt?: string;
  humanAssistance?: HumanAssistance;
}

export default function AutomationOverview() {
  const [job, setJob] = useState<AutomationJob | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const fetchJob = async (jobId: string): Promise<AutomationJob> => {
    const response = await getAutomationJob(jobId);
    const latestJob = response.data.data as AutomationJob;

    setJob(latestJob);

    if (
      latestJob.status === "completed" ||
      latestJob.status === "partially_completed" ||
      latestJob.status === "failed"
    ) {
      stopPolling();
    }

    return latestJob;
  };

  const startPolling = (jobId: string) => {
    stopPolling();

    pollingRef.current = setInterval(() => {
      fetchJob(jobId).catch(err => {
        console.error("Error checking automation job:", err);
        setError("Could not refresh job status. Retrying...");
      });
    }, 2000);
  };

  const handleStartAutomation = async () => {
    try {
      setStarting(true);
      setError("");
      setNotice("");
      stopPolling();
      setJob(null);

      const response = await startAutomation();
      const jobId = response.data.data.jobId as string;

      setNotice("Automation job added to the queue.");

      const latestJob = await fetchJob(jobId);

      if (
        latestJob.status !== "completed" &&
        latestJob.status !== "partially_completed" &&
        latestJob.status !== "failed"
      ) {
        startPolling(jobId);
      }
    } catch (err: any) {
      console.error("Could not start automation:", err);
      setError(
        err?.response?.data?.message ||
          "Could not start automation. Check your API and worker."
      );
    } finally {
      setStarting(false);
    }
  };

  const isRunning =
    starting ||
    job?.status === "queued" ||
    job?.status === "processing" ||
    job?.status === "waiting_for_human";

  const totalWebsites = job?.results?.length ?? 0;

  const verifiedWebsites =
    job?.results?.filter(result => result.status === "verified").length ?? 0;

  const failedWebsites =
    job?.results?.filter(result => result.status === "failed").length ?? 0;

  const partialWebsites =
    job?.results?.filter(
      result => result.status === "partially_verified"
    ).length ?? 0;

  const humanAssistanceRequired =
    job?.status === "waiting_for_human" &&
    job.humanAssistance?.required === true;

  return (
    <div className="automation-overview">
      <div className="automation-heading">
        <div>
          <h2>Automation Overview</h2>
          <p>Run and monitor your business profile submissions.</p>
        </div>

        <button
          className="start-automation-btn"
          onClick={handleStartAutomation}
          disabled={isRunning}
        >
          {starting ? (
            <Loader2 size={18} className="spin" />
          ) : (
            <Play size={18} />
          )}
          {isRunning ? "Automation Running..." : "Start Automation"}
        </button>
      </div>

      {notice && <div className="automation-notice">{notice}</div>}
      {error && <div className="automation-error">{error}</div>}

      {job && (
        <>
          <div className="automation-status-card">
            <div className="job-status-heading">
              <div>
                <span className="section-label">CURRENT JOB</span>
                <h3>Automation Job</h3>
                <p className="job-id">Job ID: {job._id}</p>
              </div>

              <StatusBadge status={job.status} />
            </div>

            {humanAssistanceRequired && (
              <div className="human-assistance-card">
                <div className="human-assistance-heading">
                  <ShieldAlert size={22} />
                  <div>
                    <strong>Human verification required</strong>
                    <p>
                      Automation is paused. Complete the verification in the
                      visible browser window.
                    </p>
                  </div>
                </div>

                {job.humanAssistance?.websiteName && (
                  <div className="assistance-detail">
                    <span>Website</span>
                    <strong>{job.humanAssistance.websiteName}</strong>
                  </div>
                )}

                {job.humanAssistance?.provider && (
                  <div className="assistance-detail">
                    <span>Verification provider</span>
                    <strong>{job.humanAssistance.provider}</strong>
                  </div>
                )}

                {job.humanAssistance?.reason && (
                  <div className="assistance-detail">
                    <span>Reason</span>
                    <strong>{job.humanAssistance.reason}</strong>
                  </div>
                )}

                {job.humanAssistance?.websiteUrl && (
                  <div className="assistance-detail">
                    <span>Website URL</span>
                    <a
                      href={job.humanAssistance.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open website
                    </a>
                  </div>
                )}

                <div className="assistance-instruction">
                  <UserRoundCheck size={17} />
                  Complete the verification yourself. Automation will resume
                  when the challenge is cleared.
                </div>
              </div>
            )}

            {isRunning && !humanAssistanceRequired && (
              <div className="job-progress-message">
                <Loader2 size={17} className="spin" />
                {job.status === "queued"
                  ? "Waiting for the worker to pick up this job..."
                  : "The worker is processing your selected websites..."}
              </div>
            )}

            {job.status === "failed" && job.error && (
              <div className="automation-error">{job.error}</div>
            )}

            <div className="job-stats">
              <div>
                <span>Total websites</span>
                <strong>{totalWebsites}</strong>
              </div>
              <div>
                <span>Verified</span>
                <strong>{verifiedWebsites}</strong>
              </div>
              <div>
                <span>Partially verified</span>
                <strong>{partialWebsites}</strong>
              </div>
              <div>
                <span>Failed</span>
                <strong>{failedWebsites}</strong>
              </div>
            </div>
          </div>

          <div className="website-results-card">
            <div className="results-heading">
              <div>
                <h3>Website Results</h3>
                <p>Field detection, filling and verification results.</p>
              </div>

              <button
                className="refresh-btn"
                onClick={() =>
                  fetchJob(job._id).catch(() =>
                    setError("Unable to refresh job.")
                  )
                }
                disabled={false}
                title="Refresh results"
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>

            {job.results.length === 0 ? (
              <p className="empty-results">
                No website results are available yet. Results will appear as
                the worker processes the job.
              </p>
            ) : (
              <div className="website-results-list">
                {job.results.map(result => (
                  <div className="website-result" key={result.siteId}>
                    <div className="website-result-top">
                      <div className="website-result-name">
                        <Globe size={19} />
                        <div>
                          <strong>{result.siteName}</strong>
                          <span>{result.url}</span>
                        </div>
                      </div>

                      <StatusBadge status={result.status} />
                    </div>

                    <div className="website-result-stats">
                      <span>
                        Detected: <strong>{result.detectedFields}</strong>
                      </span>
                      <span>
                        Mapped: <strong>{result.mappedFields}</strong>
                      </span>
                      <span>
                        Filled: <strong>{result.filledFields}</strong>
                      </span>
                      <span>
                        Verified: <strong>{result.verifiedFields}</strong>
                      </span>
                      <span>
                        Mismatched: <strong>{result.mismatchedFields}</strong>
                      </span>
                      <span>
                        Failed: <strong>{result.failedFields}</strong>
                      </span>
                    </div>

                    {result.message && (
                      <p className="website-result-message">
                        {result.message}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {!job && !error && (
        <div className="automation-empty-state">
          <div className="empty-icon">
            <Play size={28} />
          </div>
          <h3>Ready to automate</h3>
          <p>
            Save your company profile, select target websites, and start an
            automation job to see the results here.
          </p>
        </div>
      )}
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: JobStatus | WebsiteResult["status"];
}) {
  const label = status.replaceAll("_", " ");

  if (status === "completed" || status === "verified") {
    return (
      <span className="status-badge status-success">
        <CheckCircle2 size={14} />
        {label}
      </span>
    );
  }

  if (status === "failed") {
    return (
      <span className="status-badge status-failed">
        <XCircle size={14} />
        {label}
      </span>
    );
  }

  if (
    status === "partially_verified" ||
    status === "partially_completed"
  ) {
    return <span className="status-badge status-partial">{label}</span>;
  }

  if (status === "waiting_for_human") {
    return (
      <span className="status-badge status-human">
        <ShieldAlert size={14} />
        Human verification required
      </span>
    );
  }

  if (status === "queued") {
    return (
      <span className="status-badge status-queued">
        <Clock3 size={14} />
        {label}
      </span>
    );
  }

  return (
    <span className="status-badge status-processing">
      <Loader2 size={14} className="spin" />
      {label}
    </span>
  );
}
