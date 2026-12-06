import type { Application, ServiceCategoryId, TimelineStep } from "@/types/domain";

export interface BackendApplicationOverviewDto {
  applicationId: string;
  serviceId: string;
  serviceName: string;
  category: "GST" | "ITR" | string;
  status: string;
  appliedDate?: string;
  updatedAt?: string;
  trackingNumber?: string;
  subtitle?: string;
}

export interface BackendApplicationDocumentDto {
  documentId: string;
  documentType: string;
  fileName: string;
  fileType?: string;
  fileSize?: string;
  status: string;
  uploadedAt?: string;
  fileUrl?: string;
}

function calculateProgress(statusStr: string): number {
  const s = (statusStr || "").toUpperCase();
  if (s.includes("APPROVED") || s.includes("COMPLETED")) return 100;
  if (s.includes("REJECTED") || s.includes("FAILED")) return 100;
  if (s.includes("VERIF") || s.includes("REVIEW")) return 60;
  if (s.includes("PROCESS") || s.includes("PROGRESS")) return 40;
  return 20; // Default submitted
}

export function mapOverviewDtoToApplication(dto: BackendApplicationOverviewDto): Application {
  const dateStr = dto.appliedDate || new Date().toISOString();
  const normalizedCategory: ServiceCategoryId =
    (dto.category || "").toUpperCase() === "ITR" ? "ITR" : "GST";

  const timeline: TimelineStep[] = [
    {
      title: "Application Submitted",
      description: `${dto.serviceName} application submitted successfully.`,
      status: "completed",
      date: dateStr,
    },
    {
      title: "Under Verification",
      description: "Our compliance team is verifying your application details.",
      status:
        dto.status?.toUpperCase().includes("SUBMITTED")
          ? "current"
          : dto.status?.toUpperCase().includes("REJECTED")
          ? "pending"
          : "completed",
    },
    {
      title: "Completed",
      description: "Filing and processing completed.",
      status:
        dto.status?.toUpperCase().includes("APPROVED") ||
        dto.status?.toUpperCase().includes("COMPLETED")
          ? "completed"
          : "pending",
    },
  ];

  return {
    id: dto.applicationId,
    serviceId: dto.serviceId,
    serviceName: dto.serviceName,
    category: normalizedCategory,
    status: dto.status || "Submitted",
    progress: calculateProgress(dto.status),
    assignedExecutive: "Assigned Executive",
    paymentAmount: 0,
    paymentStatus: "Paid",
    createdAt: dateStr,
    formData: {
      applicationId: dto.applicationId,
      trackingNumber: dto.trackingNumber,
      subtitle: dto.subtitle,
      serviceName: dto.serviceName,
    },
    documents: [],
    timeline,
    chatHistory: [],
  };
}
