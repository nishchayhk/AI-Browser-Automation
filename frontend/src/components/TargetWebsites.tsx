import { useEffect, useState } from "react";
import {
  Globe,
  Save,
  Loader2,
  Plus,
  Trash2,
  ListPlus,
  ExternalLink,
  CheckSquare,
  Square,
} from "lucide-react";
import {
  getTargetWebsites,
  saveWebsiteSelection,
  addCustomWebsite,
  addCustomWebsitesBulk,
  deleteCustomWebsite,
  type TargetWebsite,
} from "../services/automation.service";

function TargetWebsites() {
  const [websites, setWebsites] = useState<TargetWebsite[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Input states for adding new websites
  const [addMode, setAddMode] = useState<"single" | "bulk">("single");
  const [singleUrl, setSingleUrl] = useState("");
  const [singleName, setSingleName] = useState("");
  const [bulkUrls, setBulkUrls] = useState("");

  useEffect(() => {
    void loadWebsites();
  }, []);

  const loadWebsites = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getTargetWebsites();
      setWebsites(response.data.data);
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to load target websites."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAddSingleWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = singleUrl.trim();
    if (!trimmedUrl) {
      setError("Please enter a website URL.");
      return;
    }

    try {
      setAdding(true);
      setError("");
      setMessage("");

      await addCustomWebsite({
        url: trimmedUrl,
        name: singleName.trim() || undefined,
      });

      setSingleUrl("");
      setSingleName("");
      setMessage("Website added successfully.");
      await loadWebsites();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to add target website."
      );
    } finally {
      setAdding(false);
    }
  };

  const handleAddBulkWebsites = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkUrls
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setError("Please enter at least one website URL.");
      return;
    }

    try {
      setAdding(true);
      setError("");
      setMessage("");

      const response = await addCustomWebsitesBulk(lines);
      const addedCount = response.data.data?.length ?? lines.length;

      setBulkUrls("");
      setMessage(`Successfully added ${addedCount} website(s).`);
      await loadWebsites();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to add target websites."
      );
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteWebsite = async (siteId: string) => {
    if (!window.confirm("Are you sure you want to delete this custom website?")) {
      return;
    }

    try {
      setDeletingId(siteId);
      setError("");
      setMessage("");

      await deleteCustomWebsite(siteId);
      setMessage("Website removed successfully.");
      await loadWebsites();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to delete target website."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const toggleWebsite = (siteId: string) => {
    setWebsites((previous) =>
      previous.map((site) =>
        site.id === siteId && site.enabled
          ? { ...site, selected: !site.selected }
          : site
      )
    );
    setMessage("");
  };

  const handleSelectAll = (select: boolean) => {
    setWebsites((previous) =>
      previous.map((site) =>
        site.enabled ? { ...site, selected: select } : site
      )
    );
    setMessage("");
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setMessage("");
      setError("");

      const selectedSiteIds = websites
        .filter((site) => site.enabled && site.selected)
        .map((site) => site.id);

      await saveWebsiteSelection(selectedSiteIds);

      setMessage("Website selection saved successfully.");
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to save website selection."
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = websites.filter(
    (site) => site.enabled && site.selected
  ).length;

  if (loading) {
    return <p>Loading target websites...</p>;
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">AUTOMATION CONFIGURATION</span>
          <h1>Target Websites</h1>
          <p>
            Add real website URLs and select the targets for your automated company registration jobs.
          </p>
        </div>

        <div className="selected-count">
          <Globe size={18} />
          <strong>{selectedCount}</strong>
          <span>Selected</span>
        </div>
      </div>

      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      {/* Add Custom Website Form */}
      <div className="add-website-panel">
        <h3>
          <Plus size={18} />
          Add Target Website
        </h3>
        <p>
          Submit real websites for dynamic automation. The platform validates URL security and checks forms automatically.
        </p>

        <div className="add-website-tabs">
          <button
            type="button"
            className={`add-website-tab ${addMode === "single" ? "active" : ""}`}
            onClick={() => setAddMode("single")}
          >
            <Plus size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
            Single URL
          </button>
          <button
            type="button"
            className={`add-website-tab ${addMode === "bulk" ? "active" : ""}`}
            onClick={() => setAddMode("bulk")}
          >
            <ListPlus size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
            Bulk URLs (10, 20, 50+)
          </button>
        </div>

        {addMode === "single" ? (
          <form onSubmit={handleAddSingleWebsite}>
            <div className="add-website-grid">
              <div className="add-website-field">
                <label>Website URL *</label>
                <input
                  type="url"
                  className="add-website-input"
                  placeholder="https://www.justdial.com/Free-Listing"
                  value={singleUrl}
                  onChange={(e) => setSingleUrl(e.target.value)}
                  required
                />
              </div>

              <div className="add-website-field">
                <label>Website Name (Optional)</label>
                <input
                  type="text"
                  className="add-website-input"
                  placeholder="e.g. Justdial Free Listing"
                  value={singleName}
                  onChange={(e) => setSingleName(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="primary-button"
                disabled={adding || !singleUrl.trim()}
              >
                {adding ? (
                  <Loader2 size={16} className="spin-icon" />
                ) : (
                  <Plus size={16} />
                )}
                {adding ? "Adding..." : "Add Website"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAddBulkWebsites}>
            <div className="add-website-grid-bulk">
              <div className="add-website-field">
                <label>Website URLs (One per line)</label>
                <textarea
                  className="bulk-textarea"
                  placeholder="https://www.justdial.com/Free-Listing&#10;https://example-listing.com/register&#10;https://another-directory.com/submit"
                  value={bulkUrls}
                  onChange={(e) => setBulkUrls(e.target.value)}
                  rows={4}
                />
              </div>

              <div>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={adding || !bulkUrls.trim()}
                >
                  {adding ? (
                    <Loader2 size={16} className="spin-icon" />
                  ) : (
                    <ListPlus size={16} />
                  )}
                  {adding ? "Adding Websites..." : "Add All Websites"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Website List Header with Select All Controls */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>
          Target Websites List ({websites.length})
        </h3>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="select-all-btn"
            onClick={() => handleSelectAll(true)}
          >
            <CheckSquare size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
            Select All
          </button>
          <button
            type="button"
            className="select-all-btn"
            onClick={() => handleSelectAll(false)}
          >
            <Square size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
            Deselect All
          </button>
        </div>
      </div>

      <div className="website-list">
        {websites.map((site) => (
          <div
            key={site.id}
            className={`website-card ${
              site.selected ? "website-selected" : ""
            }`}
          >
            <div className="website-card-icon">
              <Globe size={22} />
            </div>

            <div className="website-card-info">
              <h3>{site.name}</h3>
              <a
                href={site.url}
                target="_blank"
                rel="noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
              >
                {site.url}
                <ExternalLink size={11} />
              </a>

              <div className="website-tags" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {site.isCustom ? (
                  <span className="custom-tag">Custom Website</span>
                ) : (
                  <span className="demo-tag">Demo Website</span>
                )}

                {site.enabled ? (
                  <span className="available-tag">Available</span>
                ) : (
                  <span className="disabled-tag">Not enabled</span>
                )}
              </div>
            </div>

            <div className="website-card-actions">
              {site.isCustom && (
                <button
                  type="button"
                  className="delete-website-btn"
                  title="Delete custom website"
                  disabled={deletingId === site.id}
                  onClick={() => handleDeleteWebsite(site.id)}
                >
                  {deletingId === site.id ? (
                    <Loader2 size={16} className="spin-icon" />
                  ) : (
                    <Trash2 size={16} />
                  )}
                </button>
              )}

              <label className="website-checkbox">
                <input
                  type="checkbox"
                  checked={site.selected}
                  disabled={!site.enabled}
                  onChange={() => toggleWebsite(site.id)}
                />
                <span>Select</span>
              </label>
            </div>
          </div>
        ))}
      </div>

      {websites.length === 0 && (
        <div className="panel">
          No target websites are available. Add your first custom website above.
        </div>
      )}

      <div className="website-save-section">
        <div>
          <strong>{selectedCount} website(s) selected</strong>
          <p>Your selection will be used for the next automation job.</p>
        </div>

        <button
          className="primary-button"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <Loader2 size={17} className="spin-icon" />
          ) : (
            <Save size={17} />
          )}
          {saving ? "Saving..." : "Save Selection"}
        </button>
      </div>
    </div>
  );
}

export default TargetWebsites;
