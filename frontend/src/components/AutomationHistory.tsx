
import { useEffect, useState } from "react";
import {
  Clock3,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Globe,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  ShieldAlert,
  UserRoundCheck,
} from "lucide-react";

import { getAutomationHistory } from "../services/automation.service";
import ScreenshotModal from "./ScreenshotModal";

type JobStatus =
  | "queued"
  | "processing"
  | "waiting_for_human"
  | "completed"
  | "partially_completed"
  | "failed";

type WebsiteStatus = "verified" | "partially_verified" | "failed";

type FillStatus = "filled" | "failed" | "skipped";

type VerificationStatus = "verified" | "mismatch" | "failed";

interface FieldFillResult {
  fieldId: string;
  dataKey: string;
  status: FillStatus;
  message: string;
}

interface FieldVerificationResult {
  fieldId: string;
  dataKey: string;
  status: VerificationStatus;
  expected: string;
  actual: string;
  message: string;
}

interface UnmappedFieldDetail {
  fieldId: string;
  label: string | null;
  fieldType: string;
  reason: string;
}

interface HumanAssistance {
  required: boolean;
  requestId: string;
  status: "pending" | "waiting" | "resolved" | "expired" | "cancelled";
  provider: string;
  reason: string;
  websiteName: string;
  websiteUrl: string;
  createdAt: string;
  resolvedAt?: string;
}

interface WebsiteResult {
  siteId: string;
  siteName: string;
  url: string;
  status: WebsiteStatus;
  detectedFields: number;
  mappedFields: number;
  filledFields: number;
  verifiedFields: number;
  mismatchedFields: number;
  failedFields: number;
  unmappedFields: number;
  fillResults?: FieldFillResult[];
  verificationResults?: FieldVerificationResult[];
  unmappedFieldDetails?: UnmappedFieldDetail[];
  message?: string;
  screenshot?: string;
}

interface AutomationJob {
  _id: string;
  status: JobStatus;
  results: WebsiteResult[];
  humanAssistance?: HumanAssistance;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

interface SelectedScreenshot {
  jobId: string;
  siteId: string;
  siteName: string;
}

export default function AutomationHistory() {
  const [jobs, setJobs] = useState<AutomationJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [selectedScreenshot, setSelectedScreenshot] =
    useState<SelectedScreenshot | null>(null);

  const loadHistory = async () => {
    try {
      setError("");

      const response = await getAutomationHistory();

      setJobs(response.data.data as AutomationJob[]);
    } catch (err: any) {
      console.error("Failed to load automation history:", err);

      setError(
        err?.response?.data?.message ||
          "Unable to load automation history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const toggleDetails = (jobId: string) => {
    setExpandedJob(current => (current === jobId ? null : jobId));
  };

  if (loading) {
    return (
      <div className="history-state">
        <Loader2 size={28} className="spin" />
        <p>Loading automation history...</p>
      </div>
    );
  }

  return (
    <div className="history-page">
      <div className="history-heading">
        <div>
          <h2>Automation History</h2>
          <p>Review your previous automation jobs and their results.</p>
        </div>

        <button className="history-refresh-btn" onClick={loadHistory}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && <div className="automation-error">{error}</div>}

      {!error && jobs.length === 0 && (
        <div className="history-state">
          <Clock3 size={32} />
          <h3>No automation history yet</h3>
          <p>Your previous automation jobs will appear here.</p>
        </div>
      )}

      {jobs.length > 0 && (
        <div className="history-list">
          {jobs.map(job => {
            const isExpanded = expandedJob === job._id;
            const total = job.results.length;

            const verified = job.results.filter(
              result => result.status === "verified"
            ).length;

            const failed = job.results.filter(
              result => result.status === "failed"
            ).length;

            const partial = job.results.filter(
              result => result.status === "partially_verified"
            ).length;

            const assistance = job.humanAssistance;

            return (
              <div className="history-job-card" key={job._id}>
                <div className="history-job-main">
                  <div className="history-job-info">
                    <div className="history-job-title">
                      <h3>Automation Job</h3>
                      <StatusBadge status={job.status} />
                    </div>

                    <p className="history-job-id">ID: {job._id}</p>

                    <div className="history-job-meta">
                      <span>
                        <Clock3 size={14} />
                        {new Date(job.createdAt).toLocaleString()}
                      </span>

                      <span>
                        <Globe size={14} />
                        {total} website{total === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  <div className="history-summary">
                    <div>
                      <span>Verified</span>
                      <strong>{verified}</strong>
                    </div>

                    <div>
                      <span>Partial</span>
                      <strong>{partial}</strong>
                    </div>

                    <div>
                      <span>Failed</span>
                      <strong>{failed}</strong>
                    </div>
                  </div>

                  <button
                    className="history-details-btn"
                    onClick={() => toggleDetails(job._id)}
                  >
                    {isExpanded ? "Hide Details" : "View Details"}

                    {isExpanded ? (
                      <ChevronUp size={16} />
                    ) : (
                      <ChevronDown size={16} />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="history-job-details">
                    <div className="history-timestamps">
                      <div>
                        <span>Started At</span>
                        <strong>
                          {job.startedAt
                            ? new Date(job.startedAt).toLocaleString()
                            : "—"}
                        </strong>
                      </div>

                      <div>
                        <span>Completed At</span>
                        <strong>
                          {job.completedAt
                            ? new Date(job.completedAt).toLocaleString()
                            : "—"}
                        </strong>
                      </div>
                    </div>

                    {assistance && (
                      <div className="human-assistance-card">
                        <div className="human-assistance-heading">
                          {assistance.status === "waiting" ? (
                            <ShieldAlert size={22} />
                          ) : (
                            <UserRoundCheck size={22} />
                          )}

                          <div>
                            <strong>Human Assistance</strong>
                            <p>
                              Verification status: {assistance.status}
                            </p>
                          </div>
                        </div>

                        <div className="assistance-detail">
                          <span>Website</span>
                          <strong>{assistance.websiteName}</strong>
                        </div>

                        <div className="assistance-detail">
                          <span>Provider</span>
                          <strong>{assistance.provider}</strong>
                        </div>

                        <div className="assistance-detail">
                          <span>Reason</span>
                          <strong>{assistance.reason}</strong>
                        </div>

                        <div className="assistance-detail">
                          <span>Request ID</span>
                          <strong>{assistance.requestId}</strong>
                        </div>

                        <div className="assistance-detail">
                          <span>Requested At</span>
                          <strong>
                            {new Date(
                              assistance.createdAt
                            ).toLocaleString()}
                          </strong>
                        </div>

                        {assistance.resolvedAt && (
                          <div className="assistance-detail">
                            <span>Resolved At</span>
                            <strong>
                              {new Date(
                                assistance.resolvedAt
                              ).toLocaleString()}
                            </strong>
                          </div>
                        )}

                        {assistance.status === "waiting" && (
                          <div className="assistance-instruction">
                            <ShieldAlert size={17} />
                            This job is waiting for manual verification.
                          </div>
                        )}
                      </div>
                    )}

                    {job.error && (
                      <div className="automation-error">{job.error}</div>
                    )}

                    <h4>Website Results</h4>

                    {job.results.length === 0 ? (
                      <p>No website results available for this job.</p>
                    ) : (
                      <div className="history-website-list">
                        {job.results.map(result => (
                          <div
                            className="history-website-card"
                            key={result.siteId}
                          >
                            <div className="history-website-heading">
                              <div>
                                <strong>{result.siteName}</strong>
                                <span>{result.url}</span>
                              </div>

                              <StatusBadge status={result.status} />
                            </div>

                            <div className="history-field-stats">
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

                              <span>
                                Unmapped: <strong>{result.unmappedFields}</strong>
                              </span>
                            </div>

                            {result.message && (
                              <p className="history-result-message">
                                {result.message}
                              </p>
                            )}

                            <FieldLevelReport result={result} />

                            {result.screenshot && (
                              <button
                                className="view-screenshot-btn"
                                onClick={() =>
                                  setSelectedScreenshot({
                                    jobId: job._id,
                                    siteId: result.siteId,
                                    siteName: result.siteName,
                                  })
                                }
                              >
                                <ImageIcon size={16} />
                                View Screenshot
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {selectedScreenshot && (
        <ScreenshotModal
          jobId={selectedScreenshot.jobId}
          siteId={selectedScreenshot.siteId}
          siteName={selectedScreenshot.siteName}
          onClose={() => setSelectedScreenshot(null)}
        />
      )}
    </div>
  );
}

/**
 * Displays detailed field filling, verification and mapping reports.
 */
function FieldLevelReport({
  result,
}: {
  result: WebsiteResult;
}) {
  const fillResults = result.fillResults ?? [];
  const verificationResults = result.verificationResults ?? [];
  const unmappedFields = result.unmappedFieldDetails ?? [];

  const hasDetails =
    fillResults.length > 0 ||
    verificationResults.length > 0 ||
    unmappedFields.length > 0;

  if (!hasDetails) {
    return (
      <div className="field-report-empty">
        Detailed field report is not available for this job.
      </div>
    );
  }

  return (
    <details className="field-report-details">
      <summary>
        <span>View Field-Level Report</span>

        <span className="field-report-summary-count">
          {fillResults.length + verificationResults.length +
            unmappedFields.length} report entries
        </span>
      </summary>

      <div className="field-report-content">
        {fillResults.length > 0 && (
          <section className="field-report-section">
            <div className="field-report-section-heading">
              <h5>Field Filling Results</h5>
              <span>{fillResults.length} fields</span>
            </div>

            <div className="field-report-table-wrapper">
              <table className="field-report-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Profile Data Key</th>
                    <th>Status</th>
                    <th>Message</th>
                  </tr>
                </thead>

                <tbody>
                  {fillResults.map((field, index) => (
                    <tr key={`${field.fieldId}-${index}`}>
                      <td>{field.fieldId}</td>
                      <td>{field.dataKey}</td>
                      <td>
                        <FieldStatusBadge status={field.status} />
                      </td>
                      <td>{field.message || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {verificationResults.length > 0 && (
          <section className="field-report-section">
            <div className="field-report-section-heading">
              <h5>Field Verification Results</h5>
              <span>{verificationResults.length} fields</span>
            </div>

            <div className="field-report-table-wrapper">
              <table className="field-report-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Status</th>
                    <th>Expected Value</th>
                    <th>Actual Browser Value</th>
                    <th>Message</th>
                  </tr>
                </thead>

                <tbody>
                  {verificationResults.map((field, index) => (
                    <tr key={`${field.fieldId}-${index}`}>
                      <td>
                        <strong>{field.fieldId}</strong>
                        <small>{field.dataKey}</small>
                      </td>

                      <td>
                        <FieldStatusBadge status={field.status} />
                      </td>

                      <td className="field-value-cell">
                        {formatFieldValue(field.expected)}
                      </td>

                      <td className="field-value-cell">
                        {formatFieldValue(field.actual)}
                      </td>

                      <td>{field.message || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {unmappedFields.length > 0 && (
          <section className="field-report-section">
            <div className="field-report-section-heading">
              <h5>Unmapped Fields</h5>
              <span>{unmappedFields.length} fields</span>
            </div>

            <div className="field-report-table-wrapper">
              <table className="field-report-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Label</th>
                    <th>Field Type</th>
                    <th>Reason</th>
                  </tr>
                </thead>

                <tbody>
                  {unmappedFields.map((field, index) => (
                    <tr key={`${field.fieldId}-${index}`}>
                      <td>{field.fieldId}</td>
                      <td>{field.label || "—"}</td>
                      <td>{field.fieldType}</td>
                      <td>{field.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </details>
  );
}

function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function FieldStatusBadge({
  status,
}: {
  status: FillStatus | VerificationStatus;
}) {
  if (status === "filled" || status === "verified") {
    return (
      <span className="field-status-badge field-status-success">
        <CheckCircle2 size={13} />
        {status}
      </span>
    );
  }

  if (status === "failed" || status === "mismatch") {
    return (
      <span className="field-status-badge field-status-failed">
        <XCircle size={13} />
        {status}
      </span>
    );
  }

  return (
    <span className="field-status-badge field-status-skipped">
      {status}
    </span>
  );
}

function StatusBadge({
  status,
}: {
  status: JobStatus | WebsiteStatus;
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
    status === "partially_completed" ||
    status === "partially_verified"
  ) {
    return (
      <span className="status-badge status-partial">
        {label}
      </span>
    );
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
