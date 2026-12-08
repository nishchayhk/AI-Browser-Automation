import api from "./api";

export interface CompanyProfile {
  companyName: string;
  website: string;
  category: string;
  description: string;
  contactPerson: string;
  email: string;
  phone: string;
  address?: string;
}

export interface TargetWebsite {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  selected: boolean;
  isCustom?: boolean;
  createdAt?: string;
}

export const getCompanyProfile = () =>
  api.get("/company-profile");

export const saveCompanyProfile = (data: CompanyProfile) =>
  api.post("/company-profile", data);

export const updateCompanyProfile = (data: CompanyProfile) =>
  api.put("/company-profile", data);

export const getTargetWebsites = () =>
  api.get("/target-websites");

export const addCustomWebsite = (data: { url: string; name?: string }) =>
  api.post("/target-websites", data);

export const addCustomWebsitesBulk = (urls: string[]) =>
  api.post("/target-websites", { urls });

export const deleteCustomWebsite = (id: string) =>
  api.delete(`/target-websites/${id}`);

export const saveWebsiteSelection = (siteIds: string[]) =>
  api.put("/target-websites/selection", { siteIds });

export const startAutomation = () =>
  api.post("/automation/start");

export const getAutomationJob = (jobId: string) =>
  api.get(`/automation/${jobId}`);

export const getAutomationHistory = () =>
  api.get("/automation/history");
