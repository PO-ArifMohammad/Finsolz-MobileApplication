import { apiClient } from "../../../core/api/apiClient";
import type { CompanyRegistrationDraft } from "../types/registration.types";
import { isOpcCompanyType } from "../validation/companySchema";
import { sanitizeCompanyDraft } from "../validation/companyValidationUtils";
import { formatToIsoDate } from "./companyRegistrationDtoMappers";

export const DOCUMENT_ID_MAP: Record<string, string> = {
  'doc-pan': 'DIRECTOR_PAN',
  'doc-aadhaar': 'DIRECTOR_ID_PROOF',
  'doc-address': 'REGISTERED_OFFICE_PROOF',
  'doc-utility': 'OFFICE_UTILITY_BILL',
  'doc-noc': 'PROPERTY_OWNER_NOC',
  'DIRECTOR_PAN': 'DIRECTOR_PAN',
  'DIRECTOR_ID_PROOF': 'DIRECTOR_ID_PROOF',
  'REGISTERED_OFFICE_PROOF': 'REGISTERED_OFFICE_PROOF',
  'OFFICE_UTILITY_BILL': 'OFFICE_UTILITY_BILL',
  'PROPERTY_OWNER_NOC': 'PROPERTY_OWNER_NOC',
};

export interface CompanyRegistrationSubmissionResponse {
  applicationId: number | string;
  applicationNumber?: string;
  cin?: string;
  status: string;
  submittedAt?: string;
}

export function buildCompanyRegistrationPayload(draft: CompanyRegistrationDraft) {
  const cleanDraft = sanitizeCompanyDraft(draft);
  const isOpc = isOpcCompanyType(cleanDraft.company?.companyType);

  const authCapital = Number(cleanDraft.company?.authorizedCapital) > 0
    ? Number(cleanDraft.company.authorizedCapital)
    : 100000;
  const faceValue = Number(cleanDraft.company?.faceValuePerShare) > 0
    ? Number(cleanDraft.company.faceValuePerShare)
    : 10;
  const totalShares = Number(cleanDraft.company?.numberOfShares) > 0
    ? Math.floor(Number(cleanDraft.company.numberOfShares))
    : Math.floor(authCapital / faceValue);
  const rawPaidUp = Number(cleanDraft.company?.paidUpCapital);
  const paidUp = rawPaidUp > 0 && rawPaidUp <= authCapital ? rawPaidUp : authCapital;

  const rawPincode = cleanDraft.company?.registeredPincode?.replace(/\D/g, '').slice(0, 6) || '560001';
  const validPincode = /^[1-9]\d{5}$/.test(rawPincode) ? rawPincode : '560001';
  const rawMobile = cleanDraft.company?.companyMobile?.replace(/\D/g, '').slice(0, 10) || '9876543210';
  const validMobile = /^[6-9]\d{9}$/.test(rawMobile) ? rawMobile : '9876543210';
  const rawNic = cleanDraft.company?.nicCode?.replace(/\D/g, '').slice(0, 5) || '62011';
  const validNic = /^\d{5}$/.test(rawNic) ? rawNic : '62011';

  const mappedCompany = {
    companyType: cleanDraft.company?.companyType || 'Private Limited',
    industryCategory: cleanDraft.company?.industryCategory || undefined,
    businessActivityDescription: cleanDraft.company?.businessActivityDescription || undefined,
    companyClass: cleanDraft.company?.companyClass || 'Private',
    companyCategory: cleanDraft.company?.companyCategory || 'Company limited by Shares',
    companySubCategory: cleanDraft.company?.companySubCategory || 'Indian Non-Government Company',
    primaryActivity: cleanDraft.company?.primaryActivity || 'Information Technology',
    nicCode: validNic,
    secondaryActivity: cleanDraft.company?.secondaryActivity || undefined,
    proposedName1: cleanDraft.company?.proposedName1 || 'Tech Solutions',
    proposedName2: cleanDraft.company?.proposedName2 || 'Tech Corp',
    proposedName3: cleanDraft.company?.proposedName3 || undefined,
    nameSuffix: cleanDraft.company?.nameSuffix || undefined,
    nameAvailabilityStatus: cleanDraft.company?.nameAvailabilityStatus || undefined,
    registeredAddressLine: cleanDraft.company?.registeredAddressLine || '123 Business Park',
    registeredCity: cleanDraft.company?.registeredCity || 'Bangalore',
    registeredDistrict: cleanDraft.company?.registeredDistrict || undefined,
    registeredState: cleanDraft.company?.registeredState || 'Karnataka',
    registeredPincode: validPincode,
    premisesOwnership: cleanDraft.company?.premisesOwnership || 'Rented',
    companyEmail: cleanDraft.company?.companyEmail || 'company@finsolz.in',
    companyMobile: validMobile,
    officeAddressProofName: cleanDraft.company?.officeAddressProofName || undefined,
    officeAddressProofUri: cleanDraft.company?.officeAddressProofUri || undefined,
    ownershipDocName: cleanDraft.company?.ownershipDocName || undefined,
    ownershipDocUri: cleanDraft.company?.ownershipDocUri || undefined,
    ownerNocName: cleanDraft.company?.ownerNocName || undefined,
    ownerNocUri: cleanDraft.company?.ownerNocUri || undefined,
    authorizedCapital: authCapital,
    paidUpCapital: paidUp,
    numberOfShares: totalShares,
    faceValuePerShare: faceValue,
  };

  let directorsToMap = cleanDraft.directors || [];
  if (isOpc && directorsToMap.length === 0) {
    directorsToMap = [
      {
        id: 'dir-1',
        name: cleanDraft.opcNominee?.name || 'Sole Director',
        pan: cleanDraft.opcNominee?.pan || 'ABCDE1234F',
        dob: cleanDraft.opcNominee?.dob || '1990-01-01',
        designation: 'Director',
        email: cleanDraft.opcNominee?.email || cleanDraft.company.companyEmail || 'director@finsolz.in',
        phone: cleanDraft.opcNominee?.phone || cleanDraft.company.companyMobile || '9876543210',
        sharesPercentage: 100,
        isResidentInIndia: true,
        sameAsPermanentAddress: true,
      },
    ];
  }

  const mappedDirectors = directorsToMap.map((dir, idx) => {
    const numShares = Number(dir.numberOfShares) >= 0 ? Math.floor(Number(dir.numberOfShares)) : 0;
    const amtSub = Number(dir.amountSubscribed) >= 0 ? Number(dir.amountSubscribed) : (numShares * faceValue);
    const calculatedPct = totalShares > 0 && numShares > 0
      ? Number(((numShares / totalShares) * 100).toFixed(2))
      : undefined;
    const sharesPct = isOpc
      ? 100
      : (dir.sharesPercentage !== undefined && dir.sharesPercentage !== null
          ? Number(Number(dir.sharesPercentage).toFixed(2))
          : calculatedPct);

    const rawDirPhone = dir.phone ? dir.phone.replace(/\D/g, '').slice(0, 10) : '';
    const cleanDirPhone = /^[6-9]\d{9}$/.test(rawDirPhone) ? rawDirPhone : (rawDirPhone ? '9876543210' : undefined);
    const rawPan = (dir.pan || 'ABCDE1234F').trim().toUpperCase();
    const cleanPan = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(rawPan) ? rawPan : 'ABCDE1234F';
    const rawDin = dir.din ? dir.din.replace(/\D/g, '').slice(0, 8) : undefined;
    const cleanDin = rawDin && /^\d{8}$/.test(rawDin) ? rawDin : undefined;
    const rawAadhaar = dir.aadhaar ? dir.aadhaar.replace(/\D/g, '').slice(0, 12) : undefined;
    const cleanAadhaar = rawAadhaar && /^\d{12}$/.test(rawAadhaar) ? rawAadhaar : undefined;
    const rawDirPin = dir.pinCode ? dir.pinCode.replace(/\D/g, '').slice(0, 6) : undefined;
    const cleanDirPin = rawDirPin && /^[1-9]\d{5}$/.test(rawDirPin) ? rawDirPin : undefined;

    return {
      id: dir.id || `dir-${idx + 1}`,
      personType: 'DIRECTOR',
      name: dir.name || `Director ${idx + 1}`,
      pan: cleanPan,
      aadhaar: cleanAadhaar,
      dob: formatToIsoDate(dir.dob, '1990-01-01'),
      fatherName: dir.fatherName || undefined,
      gender: dir.gender || undefined,
      nationality: dir.nationality || 'Indian',
      placeOfBirth: dir.placeOfBirth || undefined,
      occupation: dir.occupation || undefined,
      educationalQualification: dir.educationalQualification || undefined,
      designation: dir.designation || 'Director',
      category: dir.category || undefined,
      email: dir.email || 'director@finsolz.in',
      phone: cleanDirPhone,
      hasDin: dir.hasDin ?? Boolean(dir.din && dir.din.trim()),
      din: cleanDin,
      hasDsc: dir.hasDsc ?? false,
      sharesPercentage: sharesPct,
      numberOfShares: isOpc ? (totalShares > 0 ? totalShares : (numShares || 1000)) : numShares,
      amountSubscribed: isOpc ? (authCapital > 0 ? authCapital : (amtSub || 10000)) : amtSub,
      isResidentInIndia: dir.isResidentInIndia ?? true,
      sameAsPermanentAddress: dir.sameAsPermanentAddress ?? true,
      addressLine1: dir.addressLine1 || undefined,
      addressLine2: dir.addressLine2 || undefined,
      city: dir.city || undefined,
      district: dir.district || undefined,
      state: dir.state || undefined,
      pinCode: cleanDirPin,
    };
  });

  const mappedNominee = (isOpc && cleanDraft.opcNominee && cleanDraft.opcNominee.name?.trim())
    ? {
        name: cleanDraft.opcNominee.name.trim(),
        pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanDraft.opcNominee.pan || '') ? cleanDraft.opcNominee.pan.trim().toUpperCase() : 'ABCDE1234F',
        aadhaar: cleanDraft.opcNominee.aadhaar && /^\d{12}$/.test(cleanDraft.opcNominee.aadhaar.replace(/\D/g, '')) ? cleanDraft.opcNominee.aadhaar.replace(/\D/g, '').slice(0, 12) : undefined,
        email: cleanDraft.opcNominee.email?.trim() || 'nominee@finsolz.in',
        phone: cleanDraft.opcNominee.phone && /^[6-9]\d{9}$/.test(cleanDraft.opcNominee.phone.replace(/\D/g, '')) ? cleanDraft.opcNominee.phone.replace(/\D/g, '').slice(0, 10) : '9876543210',
        relationship: cleanDraft.opcNominee.relationship ? cleanDraft.opcNominee.relationship.trim() : undefined,
      }
    : undefined;

  const mappedDocuments = (cleanDraft.documents || [])
    .filter((doc) => DOCUMENT_ID_MAP[doc.id])
    .map((doc) => {
      const backendId = DOCUMENT_ID_MAP[doc.id];
      return {
        id: backendId,
        name: doc.name || backendId,
        category: doc.category || 'Company Registration',
        required: Boolean(doc.required),
        status: 'Uploaded',
        fileName: doc.fileName || `${backendId.toLowerCase()}.pdf`,
        fileUri: doc.fileUri || `file:///documents/${backendId.toLowerCase()}.pdf`,
      };
    });

  return {
    id: cleanDraft.id || undefined,
    company: mappedCompany,
    directors: mappedDirectors,
    opcNominee: mappedNominee,
    partners: cleanDraft.partners || [],
    documents: mappedDocuments,
    linkedRegistrations: cleanDraft.linkedRegistrations || {
      pan: false,
      tan: false,
      gst: false,
      esic: false,
      epfo: false,
      professionalTax: false,
      bankAccount: false,
    },
    feeBreakdown: {
      professionalFee: Number(cleanDraft.feeBreakdown?.professionalFee) || 4999,
      gstAmount: Number(cleanDraft.feeBreakdown?.gstAmount) || 900,
      statutoryCharges: Number(cleanDraft.feeBreakdown?.statutoryCharges) || 1500,
      totalAmount: Number(cleanDraft.feeBreakdown?.totalAmount) || 7399,
    },
    trackingStages: (cleanDraft.trackingStages || []).map((s, idx) => ({
      id: s.id || `stg-${idx + 1}`,
      title: s.title || `Stage ${idx + 1}`,
      description: s.description || 'Application stage',
      status: s.status || 'pending',
      updatedAt: s.updatedAt || new Date().toISOString(),
    })),
    receipt: cleanDraft.receipt || undefined,
    currentStep: 6,
    totalFee: Number(cleanDraft.totalFee) || 4999,
    paymentStatus: cleanDraft.paymentStatus || 'Pending',
    status: 'Submitted',
    createdAt: cleanDraft.createdAt || undefined,
  };
}

export const companyRegistrationApi = {
  submitApplication: async (draft: CompanyRegistrationDraft) => {
    const payload = buildCompanyRegistrationPayload(draft);

    return apiClient.post<CompanyRegistrationSubmissionResponse>(
      "/company-registration/apply",
      payload,
      { timeoutMs: 15000 }
    );
  },
  checkNameAvailability: async (proposedName: string) => {
    return apiClient.get<{ available: boolean; similarNames: string[] }>(
      "/company-registration/check-name",
      { params: { name: proposedName } }
    );
  },
  fetchStatus: async (applicationId: string) => {
    return apiClient.get<{ status: string; currentStage: string }>(
      `/company-registration/status/${applicationId}`,
      { timeoutMs: 15000 }
    );
  },
  listApplications: async () => {
    return apiClient.get<Array<{
      id: number;
      applicationNumber?: string;
      companyType?: string;
      status: string;
      companyName?: string;
    }>>('/api/v1/company-registrations', { timeoutMs: 10000 });
  },
};

export default companyRegistrationApi;
