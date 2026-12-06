import type { ComponentProps } from "react";
import type Ionicons from "@expo/vector-icons/Ionicons";

export type IdeaFieldType = "text" | "multiline" | "dropdown" | "amount";

export interface IdeaField {
  key: string;
  label: string;
  type: IdeaFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  /** Minimum characters for free-text answers. */
  minLength?: number;
  maxLength?: number;
}

export interface IdeaSection {
  id: string;
  title: string;
  subtitle?: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  fields: IdeaField[];
}

export interface IdeaDocument {
  id: string;
  name: string;
  description: string;
  required: boolean;
  icon: ComponentProps<typeof Ionicons>["name"];
}

export interface IdeaApplicationConfig {
  /** Draft storage key and My Applications service id. Business and Projects never share one. */
  serviceKey: "business-idea" | "projects";
  serviceName: string;
  subtitle: string;
  headerIcon: ComponentProps<typeof Ionicons>["name"];
  sections: IdeaSection[];
  documents: IdeaDocument[];
}

export const BUSINESS_IDEA_CONFIG: IdeaApplicationConfig = {
  serviceKey: "business-idea",
  serviceName: "Business",
  subtitle: "Tell us about your business idea",
  headerIcon: "bulb-outline",
  sections: [
    {
      id: "idea",
      title: "Your Business Idea",
      subtitle: "Idea description and category",
      icon: "bulb-outline",
      fields: [
        { key: "ideaDescription", label: "Business idea or product description", type: "multiline", required: true, minLength: 20, maxLength: 1000, placeholder: "Describe your idea" },
        { key: "businessType", label: "Type of business", type: "dropdown", required: true, options: ["Product-based", "Service-based", "Trading / Retail", "Manufacturing", "Online / E-commerce", "Other"] },
        { key: "businessCategory", label: "Business category", type: "dropdown", required: true, options: ["Food & Beverage", "Retail", "Technology", "Manufacturing", "Agriculture", "Education", "Healthcare", "Fashion & Lifestyle", "Professional Services", "Other"] },
      ],
    },
    {
      id: "market",
      title: "Market & Location",
      subtitle: "Target audience and operational location",
      icon: "people-outline",
      fields: [
        { key: "targetAudience", label: "Target audience and potential customers", type: "multiline", required: true, minLength: 10, maxLength: 500, placeholder: "Who will buy from you?" },
        { key: "location", label: "Business location", type: "text", required: true, maxLength: 150, placeholder: "City or area" },
      ],
    },
    {
      id: "requirements",
      title: "Requirements & Budget",
      subtitle: "Capital requirements and investment budget",
      icon: "wallet-outline",
      fields: [
        { key: "requirements", label: "Small-scale business requirements and objectives", type: "multiline", required: true, minLength: 10, maxLength: 800, placeholder: "Needs and goals" },
        { key: "estimatedInvestment", label: "Estimated investment / budget (₹)", type: "amount", required: true, placeholder: "e.g. 5,00,000" },
      ],
    },
    {
      id: "ca",
      title: "CA Support",
      subtitle: "CA advisory and assistance",
      icon: "briefcase-outline",
      fields: [
        { key: "caServices", label: "CA services needed", type: "dropdown", required: false, options: ["Business registration", "GST registration", "Accounting & bookkeeping", "Tax planning", "Multiple services", "Not sure yet"] },
        { key: "caRequirements", label: "CA-related requirements", type: "multiline", required: false, maxLength: 500, placeholder: "Help needed from a CA" },
      ],
    },
  ],
  documents: [
    { id: "pan-card", name: "PAN Card", description: "PAN card of the applicant", required: true, icon: "card-outline" },
    { id: "address-proof", name: "Business Location Address Proof", description: "Rent agreement, utility bill or ownership proof", required: true, icon: "location-outline" },
    { id: "business-plan", name: "Business Plan / Idea Note", description: "Any written plan, pitch or project note", required: false, icon: "document-text-outline" },
    { id: "ca-documents", name: "Other CA-related Documents", description: "Existing registrations, licences or financial records", required: false, icon: "folder-open-outline" },
  ],
};

export const PROJECTS_CONFIG: IdeaApplicationConfig = {
  serviceKey: "projects",
  serviceName: "Projects",
  subtitle: "Tell us about your project idea",
  headerIcon: "construct-outline",
  sections: [
    {
      id: "overview",
      title: "Project Overview",
      subtitle: "Project name and category",
      icon: "construct-outline",
      fields: [
        { key: "projectName", label: "Project or idea name", type: "text", required: true, maxLength: 100, placeholder: "Name of your project" },
        { key: "projectType", label: "Type of idea / project", type: "dropdown", required: true, options: ["Infrastructure", "Technology / Software", "Manufacturing", "Real Estate / Construction", "Renewable Energy", "Agriculture", "Social / Community", "Other"] },
        { key: "description", label: "Detailed project description", type: "multiline", required: true, minLength: 20, maxLength: 1500, placeholder: "Describe the project" },
      ],
    },
    {
      id: "implementation",
      title: "Implementation & Requirements",
      subtitle: "Outcomes and start requirements",
      icon: "list-outline",
      fields: [
        { key: "implementation", label: "What do you want to implement?", type: "multiline", required: true, minLength: 10, maxLength: 1000, placeholder: "Outcome you want" },
        { key: "startRequirements", label: "Requirements to start the project", type: "multiline", required: true, minLength: 10, maxLength: 1000, placeholder: "Approvals and inputs" },
      ],
    },
    {
      id: "budget",
      title: "Budget & Resources",
      subtitle: "Budget estimates and required resources",
      icon: "wallet-outline",
      fields: [
        { key: "budget", label: "Estimated budget (₹)", type: "amount", required: true, placeholder: "e.g. 25,00,000" },
        { key: "resources", label: "Resources or infrastructure required", type: "multiline", required: true, minLength: 10, maxLength: 1000, placeholder: "Land, team, equipment" },
      ],
    },
  ],
  documents: [
    { id: "id-proof", name: "Applicant ID Proof", description: "PAN, Aadhaar or other government ID", required: true, icon: "card-outline" },
    { id: "project-proposal", name: "Project Proposal / Concept Note", description: "Any written proposal or concept note", required: false, icon: "document-text-outline" },
    { id: "site-documents", name: "Site / Land Documents", description: "Ownership, lease or site details, if applicable", required: false, icon: "map-outline" },
    { id: "cost-estimates", name: "Cost Estimates / Quotations", description: "Vendor quotations or budget sheets", required: false, icon: "calculator-outline" },
  ],
};
