import { useApplicationStore } from '@/store/applicationStore';
import { getActiveCustomerMobile, removeDraftRecord, persistDraftRecord } from '@/store/applicationStorage';
import {
  BACKEND_DOC_TYPE_BY_UI_ID,
  type ReviewResponseV1,
} from '../services/companyRegistrationV1Mappers';
import type { CompanyDoc, CompanyRegistrationDraft } from '../types/registration.types';
import type { CompanyType } from '../types/company.types';
import type { DirectorInfo } from '../types/director.types';
import { getInitialDraft } from './initialDraft';
import { getSuffixForType, isOpcCompanyType } from '../validation/companySchema';

const normalizeStr = (val?: string | null): string => (val || '').trim().toLowerCase();

const toNumericString = (val?: string | null): string =>
  val && /^[1-9][0-9]*$/.test(val.trim()) ? val.trim() : '';

/** Syncs Backend ReviewResponse IDs (application, persons, shareholdings, documents) back into store state. */
export const syncReviewResponseToDraftState = (
  draft: CompanyRegistrationDraft,
  review: ReviewResponseV1,
): { registrationId: string; draft: CompanyRegistrationDraft } => {
  if (!review?.application?.id) {
    return {
      registrationId: toNumericString(draft.id),
      draft,
    };
  }
  const numericRegId = String(review.application.id);
  const backendPeople = Array.isArray(review.persons) ? review.persons : [];
  const backendNonNominees = backendPeople.filter((p) => normalizeStr(p.personType) !== 'nominee');
  const backendNominee = backendPeople.find((p) => normalizeStr(p.personType) === 'nominee');
  const backendShareholdings = Array.isArray(review.shareholdings) ? review.shareholdings : [];
  const backendDocs = Array.isArray(review.documents) ? review.documents : [];

  const usedPersonIds = new Set<number>();
  const usedShareholdingIds = new Set<number>();
  const updatedDirectors = draft.directors.map((dir, idx) => {
    const matchedPerson =
      (dir.backendPersonId
        ? backendNonNominees.find((p) => p.id === dir.backendPersonId && !usedPersonIds.has(p.id))
        : undefined) ||
      backendNonNominees.find(
        (p) =>
          !usedPersonIds.has(p.id) &&
          normalizeStr(p.pan) === normalizeStr(dir.pan) &&
          normalizeStr(p.name) === normalizeStr(dir.name),
      ) ||
      backendNonNominees.find(
        (p) => !usedPersonIds.has(p.id) && normalizeStr(p.pan) === normalizeStr(dir.pan),
      ) ||
      (backendNonNominees[idx] && !usedPersonIds.has(backendNonNominees[idx].id)
        ? backendNonNominees[idx]
        : undefined) ||
      backendNonNominees.find((p) => !usedPersonIds.has(p.id));
    if (matchedPerson?.id) usedPersonIds.add(matchedPerson.id);

    const matchedHolding =
      (dir.backendShareholdingId
        ? backendShareholdings.find((sh) => sh.id === dir.backendShareholdingId && !usedShareholdingIds.has(sh.id))
        : undefined) ||
      backendShareholdings.find(
        (sh) => !usedShareholdingIds.has(sh.id) && normalizeStr(sh.person) === normalizeStr(dir.name),
      ) ||
      (backendShareholdings[idx] && !usedShareholdingIds.has(backendShareholdings[idx].id)
        ? backendShareholdings[idx]
        : undefined) ||
      backendShareholdings.find((sh) => !usedShareholdingIds.has(sh.id));
    if (matchedHolding?.id) usedShareholdingIds.add(matchedHolding.id);

    return {
      ...dir,
      backendPersonId: matchedPerson?.id ?? dir.backendPersonId,
      backendShareholdingId: matchedHolding?.id ?? dir.backendShareholdingId,
    };
  });

  const updatedNominee = draft.opcNominee
    ? {
        ...draft.opcNominee,
        backendPersonId: backendNominee?.id ?? draft.opcNominee.backendPersonId,
      }
    : undefined;

  const updatedDocuments = draft.documents.map((doc) => {
    const expectedBackendType = BACKEND_DOC_TYPE_BY_UI_ID[doc.id];
    if (!expectedBackendType) return doc;
    const remoteDoc = backendDocs.find((r) => r.documentType === expectedBackendType);
    if (!remoteDoc) {
      return { ...doc, backendDocumentId: undefined };
    }
    return {
      ...doc,
      backendDocumentId: remoteDoc.id,
      status: (doc.status === 'Uploaded' || remoteDoc.status === 'UPLOADED' ? 'Uploaded' : doc.status) as CompanyDoc['status'],
      mimeType: doc.mimeType || remoteDoc.mimeType || undefined,
    };
  });

  const appNumber = review.application.applicationNumber || draft.applicationNumber;
  const resolvedDraftId = appNumber || draft.id || numericRegId;

  return {
    registrationId: numericRegId,
    draft: {
      ...draft,
      id: resolvedDraftId,
      applicationNumber: appNumber,
      directors: updatedDirectors,
      opcNominee: updatedNominee,
      documents: updatedDocuments,
    },
  };
};

/** Marks documents uploaded via Step 5 GST-style multipart endpoint as synced in store. */
export const applyUploadedDocsToDraft = (
  docs: CompanyDoc[],
  uploadedUiIds: string[],
  documentRowId?: number | null,
): CompanyDoc[] => {
  if (!uploadedUiIds.length) return docs;
  const syncId = documentRowId ?? 1;
  return docs.map((doc) =>
    uploadedUiIds.includes(doc.id)
      ? { ...doc, status: 'Uploaded', backendDocumentId: syncId }
      : doc,
  );
};

/** Clears local CR draft and refreshes backend applications after submission. */
export const finalizeSubmittedRegistrationState = (
  draft: CompanyRegistrationDraft,
  _registrationId: string | null,
  appId: string,
  _statusText?: string,
): { realId: string; dateStr: string } => {
  const realId = appId || draft.id || `APP-${Date.now().toString().slice(-6)}`;
  const dateStr = new Date().toISOString().split('T')[0];
  const appStore = useApplicationStore.getState();
  appStore.clearCompanyRegistrationDraft?.();
  void removeDraftRecord(getActiveCustomerMobile(), 'company-registration').finally(() => {
    void appStore.loadApplications?.();
  });
  return { realId, dateStr };
};

/** Creates a clean initial CompanyRegistrationDraft preserving only the new companyType. */
export const createFreshCompanyDraft = (newType: CompanyType): CompanyRegistrationDraft => {
  const initial = getInitialDraft();
  const isOpc = isOpcCompanyType(newType);
  const suffix = getSuffixForType(newType);
  let directors: DirectorInfo[] = [];
  if (isOpc) {
    directors = [
      {
        id: 'dir-1',
        name: '',
        pan: '',
        dob: '',
        fatherName: '',
        gender: '',
        nationality: 'Indian',
        occupation: '',
        educationalQualification: '',
        designation: '',
        category: '',
        email: '',
        phone: '',
        hasDin: false,
        hasDsc: false,
        sharesPercentage: 100,
        isResidentInIndia: true,
        sameAsPermanentAddress: true,
      },
    ];
  }

  return {
    ...initial,
    company: {
      ...initial.company,
      companyType: newType,
      nameSuffix: suffix,
    },
    directors,
    documents: initial.documents.map((d) => ({ ...d })),
    currentStep: 1,
  };
};

/** Builds full reset store state when changing Company Type from Step 7 Review. */
export const createFreshCompanyTypeState = (newType: CompanyType) => {
  const nextDraft = createFreshCompanyDraft(newType);
  try {
    useApplicationStore.getState().saveCompanyRegistrationDraft({
      step: 1,
      stepIndex: 1,
      formData: nextDraft as any,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    void persistDraftRecord('company-registration', { step: 1, stepIndex: 1, formData: nextDraft });
  } catch {
    // Non-blocking local storage sync
  }

  return {
    registrationId: null,
    registeredOfficeId: null,
    draft: nextDraft,
    fieldErrors: {},
    editingStep: null,
    editingSection: null,
    reviewEditInitialCompanyType: null,
    expandedDirectorId: null,
    activeDirectorDraft: null,
  };
};
