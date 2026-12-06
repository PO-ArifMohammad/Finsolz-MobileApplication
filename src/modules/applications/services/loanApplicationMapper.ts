import { apiClient } from '@/core/api/apiClient';
import { logger } from '@/core/logging/logger';
import { getErrorMessage } from '@/core/error-handling/errorMessage';
import { getServiceTimeline } from '@/store/applicationDraftMappers';
import type { Application } from '@/types/domain';

export type LoanServiceId =
  | 'personal-loan'
  | 'home-loan'
  | 'property-loan'
  | 'vehicle-loan'
  | 'machinery-loan'
  | 'msme-loan'
  | 'business-loan'
  | 'project-finance';

const LOAN_LABELS: Record<LoanServiceId, string> = {
  'personal-loan': 'Personal Loan',
  'home-loan': 'Home Loan',
  'property-loan': 'Property Loan',
  'vehicle-loan': 'Vehicle Loan',
  'machinery-loan': 'Machinery Loans',
  'msme-loan': 'MSME Loan',
  'business-loan': 'Business & Working Capital Loan',
  'project-finance': 'Project Finance',
};

export const LOAN_SERVICE_IDS: readonly LoanServiceId[] = Object.keys(LOAN_LABELS) as LoanServiceId[];

const BASE64_SIGNATURES: [string, string][] = [
  ['JVBERi0', 'application/pdf'],
  ['iVBORw0KGgo', 'image/png'],
  ['R0lGOD', 'image/gif'],
  ['UklGR', 'image/webp'],
];

export const toLoanDataUri = (raw?: string | null): string | undefined => {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:')) return trimmed;
  const matched = BASE64_SIGNATURES.find(([prefix]) => trimmed.startsWith(prefix));
  return `data:${matched ? matched[1] : 'image/jpeg'};base64,${trimmed}`;
};

export const unwrapLoanArray = <T>(res: unknown): T[] => {
  if (Array.isArray(res)) return res as T[];
  if (!res || typeof res !== 'object') return [];
  const obj = res as Record<string, unknown>;
  const nested = (obj.data && typeof obj.data === 'object' ? obj.data : null) as Record<string, unknown> | null;
  const candidate =
    [obj.data, obj.content, obj.applications, obj.items, obj.results, nested?.applications, nested?.content, nested?.items]
      .find(Array.isArray);
  return Array.isArray(candidate) ? (candidate as T[]) : [];
};

const normalizeLoanStatus = (raw?: string | null): Application['status'] => {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper === 'UNDER_REVIEW' || upper === 'UNDER_VERIFICATION' || upper === 'UNDERWRITING' || upper === 'IN_REVIEW') {
    return 'Under Verification';
  }
  if (upper === 'IN_PROGRESS' || upper === 'PROCESSING') return 'In Progress';
  if (upper === 'APPROVED' || upper === 'SANCTIONED') return 'Approved';
  if (upper === 'COMPLETED' || upper === 'DISBURSED') return 'Completed';
  if (upper === 'REJECTED') return 'Rejected';
  if (upper === 'QUERY_RAISED' || upper === 'ACTION_REQUIRED') return 'Action Required';
  return 'Submitted';
};

const isSubmittedStatus = (raw?: string | null): boolean => {
  const upper = String(raw || '').trim().toUpperCase();
  return Boolean(upper) && upper !== 'DRAFT';
};

const optText = (val: unknown): string | undefined => {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const formatEnumText = (raw: unknown): string | undefined => {
  const text = optText(raw);
  if (!text) return undefined;
  return text
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

export interface LoanOverviewHighlight {
  label: string;
  value: string;
  icon: string;
}

export const resolveLoanOverviewHighlight = (
  serviceId: LoanServiceId,
  d: Record<string, unknown>,
): LoanOverviewHighlight => {
  if (serviceId === 'business-loan') {
    const bp = d.businessProfile && typeof d.businessProfile === 'object' ? (d.businessProfile as Record<string, unknown>) : null;
    const tradeName =
      optText(bp?.firmName) || optText(bp?.tradeName) || optText(bp?.businessName) || optText(d.tradeName) || optText(d.firmName) || optText(d.businessName);
    if (tradeName) return { label: 'Business Trade Name', value: tradeName, icon: 'business-outline' };
    return { label: 'Loan Purpose', value: optText(d.loanPurposeOther) || formatEnumText(d.loanPurpose) || 'Business Loan', icon: 'briefcase-outline' };
  }
  if (serviceId === 'personal-loan') {
    const employer = optText(d.employerName);
    if (employer) return { label: 'Employer / Company', value: employer, icon: 'briefcase-outline' };
    const profession = optText(d.businessOrProfessionName);
    if (profession) return { label: 'Business / Profession', value: profession, icon: 'briefcase-outline' };
    return {
      label: 'Employment / Purpose',
      value: optText(d.purpose) || formatEnumText(d.loanPurpose) || formatEnumText(d.employmentType) || 'Personal Loan',
      icon: 'person-outline',
    };
  }
  if (serviceId === 'home-loan') {
    const purpose = formatEnumText(d.loanPurpose);
    const status = formatEnumText(d.propertyStatus);
    const val = purpose && status ? `${purpose} (${status})` : purpose || status || 'Home Loan';
    return { label: 'Home Loan Purpose', value: val, icon: 'home-outline' };
  }
  if (serviceId === 'property-loan') {
    const pType = String(d.propertyType || '').toUpperCase() === 'OTHER' ? optText(d.purposeOther) : formatEnumText(d.propertyType);
    const val = [pType, optText(d.city)].filter(Boolean).join(', ') || formatEnumText(d.purposeOfLoan) || 'Property Loan';
    return { label: 'Property Details', value: val, icon: 'home-outline' };
  }
  if (serviceId === 'vehicle-loan') {
    const vehicle = [optText(d.vehicleMake), optText(d.vehicleModel)].filter(Boolean).join(' ') || formatEnumText(d.vehicleCategory);
    return { label: 'Vehicle', value: vehicle || 'Vehicle Loan', icon: 'car-outline' };
  }
  if (serviceId === 'machinery-loan') {
    const machinery =
      optText(d.machineryName) ||
      (String(d.machineryType || '').toUpperCase() === 'OTHER' ? optText(d.machineryTypeOther) : formatEnumText(d.machineryType)) ||
      optText(d.businessName);
    return { label: 'Machinery Name', value: machinery || 'Machinery Loan', icon: 'construct-outline' };
  }
  if (serviceId === 'msme-loan') {
    return {
      label: 'Business / Enterprise Name',
      value: optText(d.businessName) || formatEnumText(d.businessActivity) || 'MSME Enterprise',
      icon: 'business-outline',
    };
  }
  return {
    label: 'Project Name',
    value: optText(d.projectName) || optText(d.companyName) || optText(d.projectLocation) || 'Project Finance',
    icon: 'layers-outline',
  };
};

const mapRecordToApplication = (
  serviceId: LoanServiceId,
  id: string,
  statusRaw: string,
  createdAtRaw: string | undefined,
  rawDto: Record<string, unknown>,
  serviceNameOverride?: string,
): Application => {
  const normalizedStatus = normalizeLoanStatus(statusRaw);
  const serviceName = serviceNameOverride || LOAN_LABELS[serviceId];
  const createdAt = createdAtRaw || '';
  const highlight = resolveLoanOverviewHighlight(serviceId, rawDto);
  const amount =
    rawDto.loanAmount ??
    rawDto.requestedLoanAmount ??
    rawDto.requiredFundingAmount ??
    undefined;

  return {
    id,
    serviceId,
    serviceName,
    category: 'LOANS',
    status: normalizedStatus,
    progress: normalizedStatus === 'Completed' || normalizedStatus === 'Approved' ? 100 : 40,
    assignedExecutive: 'Loan Processing Officer',
    paymentAmount: 0,
    paymentStatus: 'Paid',
    createdAt,
    formData: {
      ...rawDto,
      id,
      applicationId: id,
      loanBackendId: id,
      loanCategoryId: serviceId,
      loanAmount: amount,
      overviewHighlightLabel: highlight.label,
      overviewHighlightValue: highlight.value,
      overviewHighlightIcon: highlight.icon,
      submissionDate: createdAt || undefined,
      appliedDate: createdAt || undefined,
    },
    documents: [],
    timeline: getServiceTimeline(serviceId),
    chatHistory: [],
  };
};

interface LoanEndpointConfig {
  serviceId: LoanServiceId;
  path: string;
  extract: (dto: Record<string, unknown>) => {
    id: string;
    status: string;
    createdAt?: string;
    serviceName?: string;
  } | null;
}

const LOAN_ENDPOINTS: readonly LoanEndpointConfig[] = [
  {
    serviceId: 'personal-loan',
    path: '/loan/personal/application/my-applications',
    extract: (d) =>
      d.id
        ? {
            id: String(d.id),
            status: String(d.status || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : undefined,
          }
        : null,
  },
  {
    serviceId: 'home-loan',
    path: '/api/v1/loan/homeloan/requirements',
    extract: (d) =>
      d.homeLoanId
        ? {
            id: String(d.homeLoanId),
            status: String(d.applicationStatus || 'SUBMITTED'),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          }
        : null,
  },
  {
    serviceId: 'property-loan',
    path: '/api/v1/loan/property/application/my-applications',
    extract: (d) =>
      d.id
        ? {
            id: String(d.id),
            status: String(d.status || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          }
        : null,
  },
  {
    serviceId: 'vehicle-loan',
    path: '/loan/vehicle-loan/application/my-applications',
    extract: (d) =>
      d.vehicleLoanId
        ? {
            id: String(d.vehicleLoanId),
            status: String(d.applicationStatus || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          }
        : null,
  },
  {
    serviceId: 'machinery-loan',
    path: '/loan/machinery/application/my-applications',
    extract: (d) =>
      d.id
        ? {
            id: String(d.id),
            status: String(d.status || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : undefined,
          }
        : null,
  },
  {
    serviceId: 'msme-loan',
    path: '/loan/msme/application/my-applications',
    extract: (d) =>
      d.id
        ? {
            id: String(d.id),
            status: String(d.status || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          }
        : null,
  },
  {
    serviceId: 'business-loan',
    path: '/loan/business/application/my-applications',
    extract: (d) =>
      d.id
        ? {
            id: String(d.id),
            status: String(d.status || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : typeof d.lastActivityAt === 'string' ? d.lastActivityAt : undefined,
            serviceName:
              String(d.loanPurpose || '').toUpperCase() === 'WORKING_CAPITAL_INVENTORY'
                ? 'Working Capital Loan'
                : 'Business Loan',
          }
        : null,
  },
  {
    serviceId: 'project-finance',
    path: '/loan/project-finance/application/my-applications',
    extract: (d) =>
      d.id
        ? {
            id: String(d.id),
            status: String(d.status || ''),
            createdAt: typeof d.createdAt === 'string' ? d.createdAt : typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
          }
        : null,
  },
];

/** Fetches all submitted loan applications across all 8 loan services from backend APIs. */
export const fetchLoanApplications = async (): Promise<Application[]> => {
  const settled = await Promise.allSettled(
    LOAN_ENDPOINTS.map(async (cfg) => {
      const res = await apiClient.get<unknown>(cfg.path);
      return unwrapLoanArray<Record<string, unknown>>(res)
        .map((dto) => {
          const meta = dto && typeof dto === 'object' ? cfg.extract(dto) : null;
          if (!meta || !isSubmittedStatus(meta.status)) return null;
          return mapRecordToApplication(cfg.serviceId, meta.id, meta.status, meta.createdAt, dto, meta.serviceName);
        })
        .filter((app): app is Application => app !== null);
    }),
  );

  settled.forEach((result, idx) => {
    if (result.status === 'rejected') {
      logger.debug(`[loanApplicationMapper] Failed to fetch ${LOAN_ENDPOINTS[idx].serviceId}:`, {
        error: getErrorMessage(result.reason),
      });
    }
  });

  const fulfilled = settled.filter((r): r is PromiseFulfilledResult<Application[]> => r.status === 'fulfilled');
  if (fulfilled.length === 0) {
    const firstErr = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (firstErr) throw firstErr.reason;
  }
  return fulfilled.flatMap((r) => r.value);
};

/** Looks up a single loan application by ID when opened outside the preloaded store list. */
export const fetchLoanApplicationById = async (id: string): Promise<Application | null> => {
  const clean = id.trim();
  if (!clean) return null;
  const all = await fetchLoanApplications().catch(() => []);
  const matched = all.find(
    (app) =>
      app.id.toLowerCase() === clean.toLowerCase() ||
      String(app.formData?.loanBackendId || '').toLowerCase() === clean.toLowerCase(),
  );
  if (matched) return matched;

  if (/^LOAN-PF/i.test(clean)) {
    const pf = await apiClient.get<Record<string, unknown>>(`/loan/project-finance/application/${encodeURIComponent(clean)}`).catch(() => null);
    if (pf && pf.id && isSubmittedStatus(String(pf.status || ''))) {
      return mapRecordToApplication('project-finance', String(pf.id), String(pf.status), pf.createdAt as string | undefined, pf);
    }
  }
  if (/^LOAN-BIZ/i.test(clean)) {
    const biz = await apiClient.get<Record<string, unknown>>(`/loan/business/application/business/${encodeURIComponent(clean)}`).catch(() => null);
    if (biz && biz.id && isSubmittedStatus(String(biz.status || ''))) {
      if (!biz.businessProfile) {
        const prof = await apiClient.get<Record<string, unknown>>(`/loan/business/profile/${encodeURIComponent(clean)}`).catch(() => null);
        if (prof && typeof prof === 'object') biz.businessProfile = prof;
      }
      return mapRecordToApplication('business-loan', String(biz.id), String(biz.status), biz.createdAt as string | undefined, biz);
    }
  }
  return null;
};
