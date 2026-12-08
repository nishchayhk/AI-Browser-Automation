
import { useEffect, useState, type FormEvent } from "react";
import {
  getCompanyProfile,
  saveCompanyProfile,
  updateCompanyProfile,
  type CompanyProfile as CompanyProfileType,
} from "../services/automation.service";

const initialForm: CompanyProfileType = {
  companyName: "",
  website: "",
  category: "",
  description: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
};

function CompanyProfile() {
  const [form, setForm] = useState<CompanyProfileType>(initialForm);
  const [isExisting, setIsExisting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await getCompanyProfile();
        const profile = response.data.data;

        if (profile) {
          setForm({
            companyName: profile.companyName ?? "",
            website: profile.website ?? "",
            category: profile.category ?? "",
            description: profile.description ?? "",
            contactPerson: profile.contactPerson ?? "",
            email: profile.email ?? "",
            phone: profile.phone ?? "",
            address: profile.address ?? "",
          });
          setIsExisting(true);
        }
      } catch (err: any) {
        setError(
          err.response?.data?.message || "Unable to load company profile."
        );
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      if (isExisting) {
        await updateCompanyProfile(form);
      } else {
        await saveCompanyProfile(form);
        setIsExisting(true);
      }

      setMessage("Company profile saved successfully.");
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to save company profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Loading company profile...</p>;

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">SETTINGS</span>
          <h1>Company Profile</h1>
          <p>Manage the business information used by your automation engine.</p>
        </div>
      </div>

      <form className="panel profile-form" onSubmit={handleSubmit}>
        <h3>Business Information</h3>
        <p className="form-description">
          Enter your company details once. The automation engine will use this
          information to populate target website forms.
        </p>

        <div className="form-grid">
          <FormField label="Company Name" name="companyName" value={form.companyName} onChange={handleChange} required />
          <FormField label="Company Website" name="website" value={form.website} onChange={handleChange} required />
          <div className="form-field">
            <label htmlFor="category">Business Category</label>
            <select id="category" name="category" value={form.category} onChange={handleChange} required>
              <option value="">Select category</option>
              <option value="Software Company">Software Company</option>
              <option value="Marketing Agency">Marketing Agency</option>
              <option value="Consulting">Consulting</option>
            </select>
          </div>
          <FormField label="Contact Person" name="contactPerson" value={form.contactPerson} onChange={handleChange} required />
          <FormField label="Business Email" name="email" value={form.email} onChange={handleChange} required type="email" />
          <FormField label="Phone Number" name="phone" value={form.phone} onChange={handleChange} required />
          <FormField label="Business Address" name="address" value={form.address ?? ""} onChange={handleChange} />
        </div>

        <div className="form-field">
          <label htmlFor="description">Company Description</label>
          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={4}
          />
        </div>

        {message && <p className="success-message">{message}</p>}
        {error && <p className="error-message">{error}</p>}

        <div className="form-footer">
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Company Profile"}
          </button>
        </div>
      </form>
    </div>
  );
}

function FormField({
  label,
  name,
  value,
  onChange,
  required = false,
  type = "text",
}: {
  label: string;
  name: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <div className="form-field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
      />
    </div>
  );
}

export default CompanyProfile;
