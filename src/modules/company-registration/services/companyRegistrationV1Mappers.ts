import { isOpcCompanyType } from '../validation/companySchema';
import type { DirectorInfo, OpcNomineeInfo } from '../types/director.types';
import type { CompanyDoc, CompanyRegistrationDraft } from '../types/registration.types';
import type {
  CapitalV1Payload,
  CompanyDetailsV1Payload,
  CompanyRegistrationDocFieldKeyV1,
  CompanyRegistrationDocTypeV1,
  CreateCompanyRegistrationV1Request,
  PersonV1Payload,
  RegisteredOfficeV1Payload,
  ShareholdingV1Payload,
  UpdateCompanyRegistrationV1Request,
} from './companyRegistrationV1Types';

export * from './companyRegistrationV1Types';

export interface CompanyDocDefV1 {
  uiId: string;
  docType: CompanyRegistrationDocTypeV1;
  fieldKey: CompanyRegistrationDocFieldKeyV1;
  displayName: string;
}

/** All 8 Step-5 documents mapped 1:1 to Backend GST-style bytea columns. */
export const COMPANY_DOC_DEFINITIONS_V1: readonly CompanyDocDefV1[] = [
  { uiId: 'doc-pan', docType: 'DIRECTOR_PAN', fieldKey: 'panCard', displayName: 'PAN Card' },
  { uiId: 'doc-aadhaar', docType: 'DIRECTOR_ID_PROOF', fieldKey: 'identityAddressProof', displayName: 'Identity / Address Proof' },
  { uiId: 'doc-photo', docType: 'PASSPORT_PHOTO', fieldKey: 'passportPhoto', displayName: 'Passport Photo' },
  { uiId: 'doc-address', docType: 'REGISTERED_OFFICE_PROOF', fieldKey: 'officeAddressProof', displayName: 'Office Address Proof' },
  { uiId: 'doc-utility', docType: 'OFFICE_UTILITY_BILL', fieldKey: 'officeUtilityBill', displayName: 'Office Utility Bill' },
  { uiId: 'doc-noc', docType: 'PROPERTY_OWNER_NOC', fieldKey: 'ownerNoc', displayName: 'Owner NOC' },
  { uiId: 'doc-moa', docType: 'MOA_DOCUMENT', fieldKey: 'moaDocument', displayName: 'Memorandum of Association (MOA)' },
  { uiId: 'doc-aoa', docType: 'AOA_DOCUMENT', fieldKey: 'aoaDocument', displayName: 'Articles of Association (AOA)' },
];

/** UI document IDs mapped to all 8 Backend V1 document types. */
export const BACKEND_DOC_TYPE_BY_UI_ID: Record<string, CompanyRegistrationDocTypeV1> = COMPANY_DOC_DEFINITIONS_V1.reduce<
  Record<string, CompanyRegistrationDocTypeV1>
>((acc, def) => ({ ...acc, [def.uiId]: def.docType }), {});

/** UI document IDs mapped to GST-style multipart field names / DB bytea column keys. */
export const BACKEND_DOC_FIELD_BY_UI_ID: Record<string, CompanyRegistrationDocFieldKeyV1> = COMPANY_DOC_DEFINITIONS_V1.reduce<
  Record<string, CompanyRegistrationDocFieldKeyV1>
>((acc, def) => ({ ...acc, [def.uiId]: def.fieldKey }), {});

const CONSTITUTION_BY_TYPE: Record<string, string> = {
  'Private Limited': 'Private Limited Company',
  'One Person Company (OPC)': 'One Person Company',
  'Limited Liability Partnership (LLP)': 'Limited Liability Partnership',
  'Section 8 (NGO)': 'Section 8 Company',
  'Public Limited': 'Public Limited Company',
};

const optStr = (val?: string | null): string | undefined => {
  const trimmed = (val || '').trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const reqStr = (val?: string | null, fallback = ''): string => (val || '').trim() || fallback;

/** Converts positive numeric ID strings into Backend Long IDs. */
export const toNumericBackendId = (id?: string | number | null): number | undefined => {
  if (typeof id === 'number' && Number.isFinite(id) && id > 0) return Math.trunc(id);
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (/^[1-9][0-9]*$/.test(trimmed)) return Number(trimmed);
  }
  return undefined;
};

/** Derives non-blank constitutionType matching Backend V1 requirement. */
export const deriveConstitutionType = (companyType?: string): string => {
  const clean = reqStr(companyType, 'Private Limited');
  return CONSTITUTION_BY_TYPE[clean] || clean;
};

/** Derives Public/Private companyClass rule for Backend CompanyDetailsRequest. */
export const deriveCompanyClass = (draftCompany: CompanyRegistrationDraft['company']): string => {
  if (draftCompany.companyType === 'Public Limited' || draftCompany.companyClass === 'Public') {
    return 'Public';
  }
  return 'Private';
};

/** Normalizes DD-MM-YYYY / DD/MM/YYYY / YYYY-MM-DD strings to ISO YYYY-MM-DD for Java LocalDate. */
export const toIsoDateOrUndefined = (raw?: string | null): string | undefined => {
  const clean = (raw || '').trim();
  if (!clean) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const parts = clean.split(/[-/]/);
  if (parts.length === 3 && parts[0].length === 2 && parts[2].length === 4) {
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  return undefined;
};

const roundPct = (value: number): number => {
  const clamped = Math.max(0, Math.min(100, value));
  return Math.round(clamped * 100) / 100;
};

/** Builds Backend V1 CompanyDetailsRequest strictly matching Step 2 fields. */
export const buildCompanyDetailsV1 = (draft: CompanyRegistrationDraft): CompanyDetailsV1Payload => {
  const c = draft.company;
  return {
    companyClass: deriveCompanyClass(c),
    companyCategory: optStr(c.companyCategory),
    companySubCategory: optStr(c.companySubCategory),
    primaryActivity: reqStr(c.primaryActivity),
    nicCode: reqStr(c.nicCode),
    secondaryActivity: optStr(c.secondaryActivity),
    proposedName1: reqStr(c.proposedName1),
    proposedName2: reqStr(c.proposedName2),
    nameSuffix: optStr(c.nameSuffix),
  };
};

/** Builds Backend V1 RegisteredOfficeRequest strictly matching Step 3 fields. */
export const buildRegisteredOfficeV1 = (draft: CompanyRegistrationDraft): RegisteredOfficeV1Payload => {
  const c = draft.company;
  const email = optStr(c.companyEmail);
  const mobile = optStr(c.companyMobile);
  return {
    addressLine: reqStr(c.registeredAddressLine),
    city: reqStr(c.registeredCity),
    district: optStr(c.registeredDistrict),
    state: reqStr(c.registeredState),
    pincode: reqStr(c.registeredPincode),
    premisesOwnership: optStr(c.premisesOwnership),
    companyEmail: email,
    companyMobile: mobile && /^[6-9][0-9]{9}$/.test(mobile) ? mobile : undefined,
  };
};

const mapDirectorToPersonV1 = (d: DirectorInfo, personType: string): PersonV1Payload => {
  const phone = optStr(d.phone);
  const din = optStr(d.din);

  return {
    id: d.backendPersonId,
    personType,
    name: reqStr(d.name),
    pan: reqStr(d.pan).toUpperCase(),
    dob: toIsoDateOrUndefined(d.dob),
    designation: optStr(d.designation) || 'Director',
    email: reqStr(d.email).toLowerCase(),
    phone: phone && /^[6-9][0-9]{9}$/.test(phone) ? phone : undefined,
    din: din && /^[0-9]{8}$/.test(din) ? din : undefined,
  };
};

const mapNomineeToPersonV1 = (nominee: OpcNomineeInfo): PersonV1Payload => {
  const phone = optStr(nominee.phone);
  const aadhaar = optStr(nominee.aadhaar);
  return {
    id: nominee.backendPersonId,
    personType: 'NOMINEE',
    name: reqStr(nominee.name),
    pan: reqStr(nominee.pan).toUpperCase(),
    aadhaar: aadhaar && /^[0-9]{12}$/.test(aadhaar) ? aadhaar : undefined,
    dob: toIsoDateOrUndefined(nominee.dob),
    designation: 'Nominee',
    email: reqStr(nominee.email).toLowerCase(),
    phone: phone && /^[6-9][0-9]{9}$/.test(phone) ? phone : undefined,
    relationship: optStr(nominee.relationship),
  };
};

/** Builds Backend V1 PersonRequest array including OPC NOMINEE when applicable. */
export const buildPersonsV1 = (draft: CompanyRegistrationDraft): PersonV1Payload[] => {
  const isOpc = isOpcCompanyType(draft.company.companyType);
  const isLlp = (draft.company.companyType || '').toLowerCase().includes('llp');
  const promoterType = isLlp ? 'PARTNER' : 'DIRECTOR';
  const rawDirectors = draft.directors || [];
  const promoters = isOpc ? rawDirectors.slice(0, 1) : rawDirectors;
  const mappedPromoters = promoters.map((d) => mapDirectorToPersonV1(d, promoterType));

  if (isOpc && draft.opcNominee && optStr(draft.opcNominee.name)) {
    return [...mappedPromoters, mapNomineeToPersonV1(draft.opcNominee)];
  }
  return mappedPromoters;
};

/** Builds Backend V1 CapitalRequest enforcing positive values per Step 4 rules. */
export const buildCapitalV1 = (draft: CompanyRegistrationDraft): CapitalV1Payload => {
  const c = draft.company;
  const isOpc = isOpcCompanyType(c.companyType);
  const authCapital = Number(c.authorizedCapital) || 0;
  const faceValue = Number(c.faceValuePerShare) || 0;
  const totalAuthShares = Number(c.numberOfShares) || (faceValue > 0 ? Math.floor(authCapital / faceValue) : 0);
  const promoters = isOpc ? (draft.directors || []).slice(0, 1) : (draft.directors || []);
  const totalSubscribedShares = isOpc
    ? totalAuthShares
    : promoters.reduce((sum, d) => sum + (Number(d.numberOfShares) || 0), 0);
  const computedPaidUp = isOpc ? authCapital : (Number(c.paidUpCapital) || totalSubscribedShares * faceValue);

  return {
    authorizedCapital: authCapital,
    paidUpCapital: computedPaidUp > 0 ? computedPaidUp : authCapital,
    numberOfShares: totalAuthShares > 0 ? totalAuthShares : undefined,
    faceValuePerShare: faceValue > 0 ? faceValue : undefined,
  };
};

/** Builds Backend V1 ShareholdingRequest list strictly for non-nominee promoters. */
export const buildShareholdingsV1 = (draft: CompanyRegistrationDraft): ShareholdingV1Payload[] => {
  const c = draft.company;
  const isOpc = isOpcCompanyType(c.companyType);
  const faceValue = Number(c.faceValuePerShare) || 0;
  const authCapital = Number(c.authorizedCapital) || 0;
  const totalAuthShares = Number(c.numberOfShares) || (faceValue > 0 ? Math.floor(authCapital / faceValue) : 0);
  const promoters = isOpc ? (draft.directors || []).slice(0, 1) : (draft.directors || []);
  const totalSubscribedShares = isOpc
    ? totalAuthShares
    : promoters.reduce((sum, d) => sum + (Number(d.numberOfShares) || 0), 0);

  return promoters.map((d) => {
    const shares = isOpc ? totalAuthShares : (Number(d.numberOfShares) || 0);
    const shareValue = Math.round(shares * faceValue * 100) / 100;
    const pct = isOpc ? 100 : (totalSubscribedShares > 0 ? roundPct((shares / totalSubscribedShares) * 100) : 0);
    return {
      id: d.backendShareholdingId,
      person: reqStr(d.name),
      numberOfShares: shares,
      shareValue,
      percentage: pct,
    };
  });
};

/** Builds Step 0 POST payload creating (or updating) a DRAFT registration. */
export const buildStep0CreatePayload = (
  draft: CompanyRegistrationDraft,
  registrationId?: string | null,
): CreateCompanyRegistrationV1Request => ({
  applicationId: toNumericBackendId(registrationId),
  companyType: reqStr(draft.company.companyType),
  constitutionType: deriveConstitutionType(draft.company.companyType),
  currentStep: 1,
});

/** Builds step-specific PUT payloads for Steps 0..6. */
export const buildStepUpdatePayload = (
  step: number,
  draft: CompanyRegistrationDraft,
  nextStep: number,
): UpdateCompanyRegistrationV1Request => {
  if (step === 0) {
    return {
      companyType: reqStr(draft.company.companyType),
      constitutionType: deriveConstitutionType(draft.company.companyType),
      currentStep: nextStep,
    };
  }
  if (step === 1) {
    return {
      currentStep: nextStep,
      companyDetails: buildCompanyDetailsV1(draft),
    };
  }
  if (step === 2) {
    return {
      currentStep: nextStep,
      registeredOffice: buildRegisteredOfficeV1(draft),
    };
  }
  if (step === 3) {
    return {
      currentStep: nextStep,
      persons: buildPersonsV1(draft),
    };
  }
  if (step === 4) {
    return {
      currentStep: nextStep,
      capital: buildCapitalV1(draft),
      shareholdings: buildShareholdingsV1(draft),
    };
  }
  if (step === 5) {
    return { currentStep: nextStep };
  }
  return {
    currentStep: nextStep,
  };
};

/** Determines whether a document should be uploaded to Backend V1 on Step 5 save. */
export const isPendingBackendUploadDoc = (doc: CompanyDoc): boolean => {
  if (!BACKEND_DOC_TYPE_BY_UI_ID[doc.id]) return false;
  if (doc.status !== 'Uploaded' || !doc.fileUri) return false;
  if (doc.backendDocumentId) return false;
  const clean = doc.fileUri.trim();
  if (!clean || clean.startsWith('/api/') || /^https?:\/\//i.test(clean)) return false;
  return clean.startsWith('file://') || clean.startsWith('content://') || clean.startsWith('ph://') || clean.startsWith('/');
};
