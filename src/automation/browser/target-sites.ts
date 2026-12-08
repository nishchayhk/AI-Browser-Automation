
export interface TargetSite {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  isCustom?: boolean;
}

export const targetSites: TargetSite[] = [
  {
    id: "directory-demo",
    name: "Directory Demo",
    url: "http://127.0.0.1:4173/directory/submit",
    enabled: true,
  },
  {
    id: "form-variation-demo",
    name: "Form Variation Demo",
    url: "http://127.0.0.1:4174",
    enabled: false,
  },
  {
    id: "multi-step-demo",
    name: "Multi-Step Demo",
    url: "http://127.0.0.1:4175/",
    enabled: true,
  },
  {
    id: "captcha-demo",
    name: "CAPTCHA Human Assistance Demo",
    url: "http://127.0.0.1:4176/",
    enabled: true,
  },
];
