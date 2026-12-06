import type { LinkedRegistrations } from '../types/registration.types';

export type CompanyRegistrationDocTypeV1 =
  | 'DIRECTOR_PAN'
  | 'DIRECTOR_ID_PROOF'
  | 'PASSPORT_PHOTO'
  | 'REGISTERED_OFFICE_PROOF'
  | 'OFFICE_UTILITY_BILL'
  | 'PROPERTY_OWNER_NOC'
  | 'MOA_DOCUMENT'
  | 'AOA_DOCUMENT';

export type CompanyRegistrationDocFieldKeyV1 =
  | 'panCard'
  | 'identityAddressProof'
  | 'passportPhoto'
  | 'officeAddressProof'
  | 'officeUtilityBill'
  | 'ownerNoc'
  | 'moaDocument'
  | 'aoaDocument';

export interface CompanyRegistrationDocumentsDtoV1 {
  id?: number | null;
  registrationId: number;
  custId?: string;
  panCard?: string | null;
  identityAddressProof?: string | null;
  passportPhoto?: string | null;
  officeAddressProof?: string | null;
  officeUtilityBill?: string | null;
  ownerNoc?: string | null;
  moaDocument?: string | null;
  aoaDocument?: string | null;
}

export interface CompanyDetailsV1Payload {
  companyClass?: string;
  companyCategory?: string;
  companySubCategory?: string;
  primaryActivity: string;
  nicCode: string;
  secondaryActivity?: string;
  proposedName1: string;
  proposedName2: string;
  nameSuffix?: string;
}

export interface RegisteredOfficeV1Payload {
  addressLine: string;
  city: string;
  district?: string;
  state: string;
  pincode: string;
  premisesOwnership?: string;
  companyEmail?: string;
  companyMobile?: string;
}

export interface SubmissionResponseV1 {
  applicationId?: number;
  id?: number;
  applicationNumber?: string;
  status?: string;
  submittedAt?: string | null;
}

export interface PersonV1Payload {
  id?: number;
  personType: string;
  name: string;
  pan: string;
  aadhaar?: string;
  dob?: string;
  designation?: string;
  email: string;
  phone?: string;
  din?: string;
  relationship?: string;
}

export interface CapitalV1Payload {
  authorizedCapital: number;
  paidUpCapital: number;
  numberOfShares?: number;
  faceValuePerShare?: number;
}

export interface ShareholdingV1Payload {
  id?: number;
  person?: string;
  numberOfShares?: number;
  shareValue?: number;
  percentage?: number;
}

export type LinkedRegistrationsV1Payload = LinkedRegistrations;

export interface CreateCompanyRegistrationV1Request {
  applicationId?: number;
  companyType: string;
  constitutionType: string;
  currentStep?: number;
  companyDetails?: CompanyDetailsV1Payload;
  registeredOffice?: RegisteredOfficeV1Payload;
  persons?: PersonV1Payload[];
  capital?: CapitalV1Payload;
  shareholdings?: ShareholdingV1Payload[];
  linkedRegistrations?: LinkedRegistrationsV1Payload;
}

export interface UpdateCompanyRegistrationV1Request {
  companyType?: string;
  constitutionType?: string;
  currentStep?: number;
  companyDetails?: CompanyDetailsV1Payload;
  registeredOffice?: RegisteredOfficeV1Payload;
  persons?: PersonV1Payload[];
  capital?: CapitalV1Payload;
  shareholdings?: ShareholdingV1Payload[];
  linkedRegistrations?: LinkedRegistrationsV1Payload;
}

export interface DocumentResponseV1 {
  id: number;
  custId?: string;
  documentType: string;
  name?: string;
  category?: string;
  required?: boolean;
  fileSize?: number | null;
  mimeType?: string | null;
  status?: string;
}

export interface TrackingResponseV1 {
  id: number;
  stage: string;
  status: string;
  description?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  remarks?: string | null;
}

export interface ReviewResponseV1 {
  application: {
    id: number;
    applicationNumber: string;
    companyType: string;
    constitutionType: string;
    status: string;
    currentStep?: number | null;
    createdAt?: string | null;
    updatedAt?: string | null;
  };
  companyDetails?: (CompanyDetailsV1Payload & { id?: number }) | null;
  registeredOffice?: (RegisteredOfficeV1Payload & { id?: number }) | null;
  persons?: (PersonV1Payload & { id: number })[] | null;
  capital?: (CapitalV1Payload & { id?: number }) | null;
  shareholdings?: (ShareholdingV1Payload & { id: number })[] | null;
  documents?: DocumentResponseV1[] | null;
  linkedRegistrations?: LinkedRegistrations | null;
  payments?: unknown[] | null;
  tracking?: TrackingResponseV1[] | null;
}
