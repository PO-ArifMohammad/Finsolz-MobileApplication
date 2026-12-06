import type { CompanyRegistrationDraft, CompanyDoc } from "../types/registration.types";
import type { DirectorInfo, OpcNomineeInfo } from "../types/director.types";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import {
  sanitizeAlphabeticOnBlur,
  sanitizeCompanyNameOnBlur,
  sanitizeBusinessActivityOnBlur,
  sanitizeNicCode,
} from "@/shared/validators/nameValidator";

export const cleanStr = (val?: string, fallback = ""): string =>
  val && val.trim().length > 0 ? val.trim() : fallback;

export const extractId = (response: string): string => {
  const parts = response.split("ID: ");
  return parts.length > 1 ? parts[1].trim() : response.trim();
};

export const formatToIsoDate = (dobStr?: string, fallback = "1990-01-01"): string => {
  if (!dobStr || dobStr.trim() === "") return fallback;
  const trimmed = dobStr.trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
    const [dd, mm, yyyy] = trimmed.split("-");
    return `${yyyy}-${mm}-${dd}`;
  }
  if (/^\d{2}-\d{2}-\d{2}$/.test(trimmed)) {
    const [dd, mm, yy] = trimmed.split("-");
    const numYy = parseInt(yy, 10);
    const fullYear = numYy > 30 ? `19${yy}` : `20${yy}`;
    return `${fullYear}-${mm}-${dd}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
};

export const mapDraftToCompanyDetailsDto = (
  draft: CompanyRegistrationDraft,
  companyRegistrationId?: string,
) => {
  const company = draft.company;
  const authState = useAuthStore.getState();
  const customerId =
    authState.customer?.customerId ||
    (authState.customer as { custId?: string } | undefined)?.custId ||
    "CIXZPU77UY";

  const prop1 = sanitizeCompanyNameOnBlur(company?.proposedName1, 100);
  const prop2 = sanitizeCompanyNameOnBlur(company?.proposedName2, 100);
  const primAct = sanitizeBusinessActivityOnBlur(company?.primaryActivity, 500);
  const secAct = company?.secondaryActivity ? sanitizeBusinessActivityOnBlur(company.secondaryActivity, 500) : "";
  const nic = sanitizeNicCode(company?.nicCode);

  return {
    companyRegistrationId: companyRegistrationId || undefined,
    categoryOfCompany: cleanStr(company?.companyCategory, "Company limited by Shares"),
    subCategoryOfCompany: cleanStr(company?.companySubCategory, "Indian Non-Government Company"),
    proposedCompanyName: cleanStr(prop1, "Tech Solutions"),
    alternativeProposedName: cleanStr(prop2, "Tech Corp"),
    primaryBusinessActivity: cleanStr(primAct, "Information Technology"),
    nic5DigitCode: /^[0-9]{5}$/.test(nic) ? nic : "62011",
    secondaryActivity: secAct ? cleanStr(secAct) : undefined,
    companyStructure: cleanStr(company?.companyType, "Private Limited"),
    customerId,
  };
};

export const mapDraftToOfficeDto = (
  draft: CompanyRegistrationDraft,
  companyRegistrationId: string,
  registeredOfficeId?: string,
) => {
  const company = draft.company;
  const city = sanitizeAlphabeticOnBlur(company?.registeredCity, 30);
  const district = company?.registeredDistrict ? sanitizeAlphabeticOnBlur(company.registeredDistrict, 30) : "";
  const state = sanitizeAlphabeticOnBlur(company?.registeredState, 30);

  return {
    registeredOfficeId: registeredOfficeId || undefined,
    companyRegistrationId,
    buildingPremisesAddressLine: cleanStr(company?.registeredAddressLine, "123 Business Park"),
    city: cleanStr(city, "Bangalore"),
    district: cleanStr(district, "Bangalore"),
    state: cleanStr(state, "Karnataka"),
    pinCode: /^[0-9]{6}$/.test(company?.registeredPincode || "") ? company.registeredPincode : "560001",
    premisesOwnership: cleanStr(company?.premisesOwnership, "Rented"),
    companyEmail: cleanStr(company?.companyEmail, "company@finsolz.in"),
    mobileNumber: /^[0-9]{10}$/.test(company?.companyMobile || "") ? company.companyMobile : "9876543210",
  };
};

export const mapDraftToPromotersDto = (
  draft: CompanyRegistrationDraft,
  companyRegistrationId: string,
) => {
  const isOpc =
    draft.company?.companyType?.toLowerCase().includes("opc") ||
    draft.company?.companyType?.toLowerCase().includes("one person") ||
    draft.company?.companyType === "One Person Company (OPC)";

  if (isOpc && (!draft.directors || draft.directors.length === 0) && draft.opcNominee && draft.opcNominee.name) {
    const nominee = draft.opcNominee;
    const nomName = sanitizeAlphabeticOnBlur(nominee.name, 30);
    const nomRel = nominee.relationship ? sanitizeAlphabeticOnBlur(nominee.relationship, 30) : undefined;
    return [
      {
        companyRegistrationId,
        fullName: cleanStr(nomName, "Nominee Director"),
        panNumber: /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(nominee.pan || "")
          ? nominee.pan
          : "ABCDE1234F",
        dateOfBirth: formatToIsoDate(nominee.dob || "1990-01-01"),
        designation: "Nominee Director",
        emailAddress: cleanStr(nominee.email, "nominee@finsolz.in"),
        mobileNumber: /^[0-9]{10}$/.test(nominee.phone || "")
          ? nominee.phone
          : "9876543210",
        din: (nominee as OpcNomineeInfo & { din?: string }).din || undefined,
        relationship: nomRel ? cleanStr(nomRel) : undefined,
        aadhaarNumber: /^[0-9]{12}$/.test(nominee.aadhaar || "") ? nominee.aadhaar : undefined,
      },
    ];
  }

  const directors: DirectorInfo[] = (draft.directors && draft.directors.length > 0)
    ? draft.directors
    : [
        {
          id: "dir-1",
          name: "Director One",
          pan: "ABCDE1234F",
          email: "director@finsolz.in",
          phone: "9876543210",
          dob: "1990-01-01",
          designation: "Director",
        },
      ];

  return directors.map((d: DirectorInfo) => ({
    companyRegistrationId,
    fullName: cleanStr(sanitizeAlphabeticOnBlur(d.name, 30), "Director One"),
    panNumber: /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(d.pan || "") ? d.pan : "ABCDE1234F",
    dateOfBirth: formatToIsoDate(d.dob),
    designation: cleanStr(d.designation ? sanitizeAlphabeticOnBlur(d.designation, 30) : "Director", "Director"),
    emailAddress: cleanStr(d.email, "director@finsolz.in"),
    mobileNumber: /^[0-9]{10}$/.test(d.phone || "") ? d.phone : "9876543210",
    din: d.din || undefined,
    aadhaarNumber: /^[0-9]{12}$/.test(d.aadhaar || "") ? d.aadhaar : undefined,
  }));
};

export const mapDraftToCapitalDto = (
  draft: CompanyRegistrationDraft,
  companyRegistrationId: string,
  promoterIds: string[],
) => {
  const company = draft.company;
  const faceValue = Number(company?.faceValuePerShare) || 10;
  const authCapital = Number(company?.authorizedCapital) || 100000;
  const totalAuthShares = faceValue > 0 ? Math.floor(authCapital / faceValue) : 10000;
  const directors = draft.directors || [];

  const shareholdingPattern = promoterIds.map((pId, idx) => {
    const dir = directors[idx];
    const allocShares = Number(dir?.numberOfShares) > 0
      ? Number(dir.numberOfShares)
      : Math.floor(totalAuthShares / (promoterIds.length || 1));
    const amt = allocShares * faceValue;

    return {
      promoterDirectorId: pId,
      allocatedShares: allocShares > 0 ? allocShares : 1,
      amount: amt > 0 ? amt : faceValue,
    };
  });

  const subscribedCapital = shareholdingPattern.reduce((sum, p) => sum + p.amount, 0);

  return {
    companyRegistrationId,
    authorisedCapital: authCapital,
    faceValuePerShare: faceValue,
    authorisedShares: totalAuthShares,
    subscribedCapital: subscribedCapital > 0 ? subscribedCapital : authCapital,
    shareholdingPattern,
  };
};

export const DOCUMENT_ID_TO_BACKEND_PARAM: Record<string, string> = {
  'doc-pan': 'panCard',
  'doc-aadhaar': 'identityAddressProof',
  'doc-photo': 'passportPhoto',
  'doc-address': 'officeAddressProof',
  'doc-utility': 'officeUtilityBill',
  'doc-noc': 'ownerNoc',
  'doc-moa': 'statutoryDocuments',
  'doc-aoa': 'aoaEAoa',
};

export const mapDraftDocumentsToFileMap = (
  documents?: CompanyDoc[],
): Record<string, { uri: string; name: string }> => {
  if (!documents) return {};
  return documents
    .filter((doc): doc is CompanyDoc & { fileUri: string; id: string } => Boolean(doc?.fileUri && doc?.id))
    .reduce<Record<string, { uri: string; name: string }>>((acc, doc) => {
      const paramName = DOCUMENT_ID_TO_BACKEND_PARAM[doc.id] || doc.id;
      acc[paramName] = { uri: doc.fileUri, name: doc.fileName || `${paramName}.pdf` };
      return acc;
    }, {});
};
