export const PROJECT_CATEGORY_OPTIONS = [
  "Infrastructure",
  "Real Estate / Construction",
  "Manufacturing / Industrial",
  "Renewable Energy",
  "Agriculture / Agro-processing",
  "Healthcare",
  "Education",
  "Hospitality / Tourism",
  "Technology / IT",
  "Transport / Logistics",
  "Other",
] as const;

export const PROJECT_STATUS_OPTIONS = ["New Project", "Ongoing Project"] as const;

/** The stages offered depend on whether the project is new or already under way. */
export const PROJECT_STAGE_OPTIONS = {
  "New Project": [
    "Idea / Planning",
    "Feasibility & Approvals",
    "Land / Site Acquisition",
    "Ready to Start",
  ],
  "Ongoing Project": [
    "Setup / Construction in Progress",
    "Equipment Procurement",
    "Partially Operational",
    "Expansion",
  ],
} as const;

export const FUNDING_PURPOSE_OPTIONS = [
  "Land / Site Development",
  "Construction / Civil Work",
  "Machinery / Equipment",
  "Working Capital for Project",
  "Technology / Software",
  "Expansion",
  "Other",
] as const;

export const FUNDING_TIMELINE_OPTIONS = [
  "Immediately",
  "Within 1 month",
  "1–3 months",
  "3–6 months",
  "More than 6 months",
] as const;

export const APPLICANT_TYPE_OPTIONS = ["Individual", "Business"] as const;

export const COMPANY_CONSTITUTION_OPTIONS = [
  "Proprietorship",
  "Partnership",
  "LLP",
  "Private Limited Company",
  "Public Limited Company",
  "Other",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUS_OPTIONS)[number];
export type ApplicantType = (typeof APPLICANT_TYPE_OPTIONS)[number];

export interface ProjectFinanceFormData {
  // Project details
  projectName: string;
  projectCategory: string;
  projectCategoryOther: string;
  projectDescription: string;
  projectStatus: ProjectStatus | "";
  projectStage: string;
  projectLocation: string;

  // Funding requirements
  totalProjectCost: string;
  requiredFundingAmount: string;
  ownInvestment: string;
  fundingPurpose: string;
  fundingPurposeOther: string;
  fundUtilization: string;
  fundingTimeline: string;

  // Applicant details (name, mobile and email come from the customer's profile)
  applicantType: ApplicantType | "";
  companyName: string;
  companyConstitution: string;
  companyRegistrationNumber: string;
}

export type ProjectFinanceErrors = Partial<Record<keyof ProjectFinanceFormData, string>>;

export const createInitialProjectFinanceFormData = (): ProjectFinanceFormData => ({
  projectName: "",
  projectCategory: "",
  projectCategoryOther: "",
  projectDescription: "",
  projectStatus: "",
  projectStage: "",
  projectLocation: "",
  totalProjectCost: "",
  requiredFundingAmount: "",
  ownInvestment: "",
  fundingPurpose: "",
  fundingPurposeOther: "",
  fundUtilization: "",
  fundingTimeline: "",
  applicantType: "",
  companyName: "",
  companyConstitution: "",
  companyRegistrationNumber: "",
});
