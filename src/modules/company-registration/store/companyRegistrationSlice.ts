import { create } from 'zustand';
import type { CompanyRegistrationDraft, LinkedRegistrations, ApplicationReceipt } from '../types/registration.types';
import type { CompanyType, CompanyDetails } from '../types/company.types';
import type { DirectorInfo, OpcNomineeInfo, PartnerInfo } from '../types/director.types';
import type { DocumentStatus } from '../../../types/domain';
import { useApplicationStore } from '../../../store/applicationStore';
import { getSuffixForType, isOpcCompanyType } from '../validation/companySchema';
import { getAvailableCategoriesForType, getAvailableSubCategoriesForType } from '../validation/classificationRules';
import { sanitizeCompanyDraft } from '../validation/companyValidationUtils';
import { getInitialDraft } from './initialDraft';
import { trimDirectorData, type ActiveDirectorDraftState } from '../validation/directorGuard';
import { directorSchema } from '../validation/directorSchema';
import type { ReviewResponseV1 } from '../services/companyRegistrationV1Mappers';
import {
  applyUploadedDocsToDraft,
  createFreshCompanyTypeState,
  finalizeSubmittedRegistrationState,
  syncReviewResponseToDraftState,
} from './companyRegistrationStoreHelpers';

interface CompanyRegistrationState {
  registrationId: string | null;
  setRegistrationId: (id: string | null) => void;
  registeredOfficeId: string | null;
  setRegisteredOfficeId: (id: string | null) => void;
  draft: CompanyRegistrationDraft;
  fieldErrors: Record<string, string>;
  editingStep: number | null;
  editingSection: string | null;
  reviewEditInitialCompanyType: CompanyType | null;
  resetForNewCompanyType: (newType: CompanyType) => void;
  expandedDirectorId: string | null;
  setExpandedDirectorId: (id: string | null) => void;
  activeDirectorDraft: ActiveDirectorDraftState | null;
  setActiveDirectorDraft: (draft: ActiveDirectorDraftState | null) => void;
  saveActiveDirectorDraft: () => boolean;
  setFieldErrors: (errors: Record<string, string>) => void;
  clearFieldError: (key: string) => void;
  clearAllFieldErrors: () => void;
  setCompanyType: (type: CompanyType) => void;
  updateCompanyDetails: (details: Partial<CompanyDetails>) => void;
  addDirector: (director: DirectorInfo) => void;
  updateDirector: (id: string, director: Partial<DirectorInfo>) => void;
  removeDirector: (id: string) => void;
  addPartner: (partner: PartnerInfo) => void;
  removePartner: (id: string) => void;
  setOpcNominee: (nominee: OpcNomineeInfo) => void;
  toggleLinkedRegistration: (key: keyof LinkedRegistrations) => void;
  updateDocumentStatus: (documentId: string, status: DocumentStatus, fileUri?: string, fileName?: string, fileSize?: string, mimeType?: string, fileTypeLabel?: string) => void;
  setStep: (step: number) => void;
  startEditingStep: (step: number, section?: string | null) => void;
  clearEditingStep: () => void;
  processPayment: (paymentMethod: string) => void;
  applyReviewResponseSync: (review: ReviewResponseV1) => void;
  applyUploadedDocSync: (uploadedUiIds: string[], documentRowId?: number | null) => void;
  submitRegistrationSuccess: (appId: string, statusText?: string) => void;
  setDraft: (draft: CompanyRegistrationDraft) => void;
  resetRegistration: () => void;
}

export const useCompanyRegistrationStore = create<CompanyRegistrationState>((set, get) => ({
  registrationId: null,
  setRegistrationId: (registrationId) => set({ registrationId }),
  registeredOfficeId: null,
  setRegisteredOfficeId: (registeredOfficeId) => set({ registeredOfficeId }),
  draft: getInitialDraft(),
  fieldErrors: {},
  editingStep: null,
  editingSection: null,
  reviewEditInitialCompanyType: null,
  resetForNewCompanyType: (newType) => set(createFreshCompanyTypeState(newType)),
  expandedDirectorId: null,
  setExpandedDirectorId: (expandedDirectorId) => set({ expandedDirectorId }),
  activeDirectorDraft: null,
  setActiveDirectorDraft: (activeDirectorDraft) => {
    const current = get().activeDirectorDraft;
    if (
      current === activeDirectorDraft ||
      (current &&
        activeDirectorDraft &&
        current.id === activeDirectorDraft.id &&
        current.isDirty === activeDirectorDraft.isDirty &&
        current.formData === activeDirectorDraft.formData)
    ) {
      return;
    }
    set({ activeDirectorDraft });
  },
  saveActiveDirectorDraft: () => {
    const { activeDirectorDraft, draft, fieldErrors } = get();
    if (!activeDirectorDraft || !activeDirectorDraft.formData) return true;
    const activeId = activeDirectorDraft.id;
    const activeIdx = draft.directors.findIndex((d) => d.id === activeId);
    const validation = directorSchema.validateDirector(activeDirectorDraft.formData, activeIdx >= 0 ? activeIdx : 0);
    if (!validation.valid) {
      set({ fieldErrors: { ...fieldErrors, ...validation.fieldErrors } });
      return false;
    }
    const trimmed = trimDirectorData(activeDirectorDraft.formData);
    const nextErrors = { ...fieldErrors };
    const prefix = `dir_${activeId}_`;
    Object.keys(nextErrors).forEach((k) => {
      if (k.startsWith(prefix)) delete nextErrors[k];
    });
    set({
      fieldErrors: nextErrors,
      activeDirectorDraft: null,
      expandedDirectorId: null,
      draft: {
        ...draft,
        directors: draft.directors.map((d) => (d.id === activeId ? { ...d, ...trimmed } : d)),
      },
    });
    return true;
  },
  setFieldErrors: (fieldErrors) => set({ fieldErrors }),
  clearFieldError: (key) =>
    set((state) => {
      if (!state.fieldErrors[key]) return state;
      const next = { ...state.fieldErrors };
      delete next[key];
      return { fieldErrors: next };
    }),
  clearAllFieldErrors: () => set({ fieldErrors: {} }),
  setCompanyType: (type) =>
    set((state) => {
      const isOpc = isOpcCompanyType(type);
      let directors = state.draft.directors;
      if (isOpc && directors.length > 0) {
        directors = [{ ...directors[0], sharesPercentage: 100 }];
      } else if (isOpc && directors.length === 0) {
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
      const suffix = getSuffixForType(type);
      const nextErrors = { ...state.fieldErrors };
      delete nextErrors.companyType;
      delete nextErrors.nameSuffix;

      const validCategories = getAvailableCategoriesForType(type);
      const validSubCategories = getAvailableSubCategoriesForType(type);

      let companyCategory = state.draft.company.companyCategory;
      let companySubCategory = state.draft.company.companySubCategory;

      if (companyCategory && !validCategories.includes(companyCategory)) {
        companyCategory = '' as any;
        delete nextErrors.companyCategory;
      }
      if (companySubCategory && !validSubCategories.includes(companySubCategory)) {
        companySubCategory = '' as any;
        delete nextErrors.companySubCategory;
      }

      return {
        fieldErrors: nextErrors,
        draft: {
          ...state.draft,
          company: {
            ...state.draft.company,
            companyType: type,
            nameSuffix: suffix,
            companyCategory,
            companySubCategory,
          },
          directors,
        },
      };
    }),
  updateCompanyDetails: (details) =>
    set((state) => {
      const nextErrors = { ...state.fieldErrors };
      Object.keys(details).forEach((k) => delete nextErrors[k]);
      return {
        fieldErrors: nextErrors,
        draft: {
          ...state.draft,
          company: { ...state.draft.company, ...details },
        },
      };
    }),
  addDirector: (director) =>
    set((state) => {
      if (isOpcCompanyType(state.draft.company.companyType) && state.draft.directors.length >= 1) {
        return state;
      }
      const nextErrors = { ...state.fieldErrors };
      delete nextErrors.directorsCount;
      return {
        fieldErrors: nextErrors,
        draft: {
          ...state.draft,
          directors: [...state.draft.directors, director],
        },
      };
    }),
  updateDirector: (id, updatedFields) =>
    set((state) => {
      const nextErrors = { ...state.fieldErrors };
      Object.keys(updatedFields).forEach((k) => {
        delete nextErrors[`dir_${id}_${k}`];
        delete nextErrors[k];
      });
      return {
        fieldErrors: nextErrors,
        draft: {
          ...state.draft,
          directors: state.draft.directors.map((d) => (d.id === id ? { ...d, ...updatedFields } : d)),
        },
      };
    }),
  removeDirector: (id) =>
    set((state) => ({
      expandedDirectorId: state.expandedDirectorId === id ? null : state.expandedDirectorId,
      activeDirectorDraft: state.activeDirectorDraft?.id === id ? null : state.activeDirectorDraft,
      draft: { ...state.draft, directors: state.draft.directors.filter((d) => d.id !== id) },
    })),
  addPartner: (partner) =>
    set((state) => ({ draft: { ...state.draft, partners: [...state.draft.partners, partner] } })),
  removePartner: (id) =>
    set((state) => ({ draft: { ...state.draft, partners: state.draft.partners.filter((p) => p.id !== id) } })),
  setOpcNominee: (opcNominee) => set((state) => ({ draft: { ...state.draft, opcNominee } })),
  toggleLinkedRegistration: (key) =>
    set((state) => ({
      draft: {
        ...state.draft,
        linkedRegistrations: {
          ...state.draft.linkedRegistrations,
          [key]: !state.draft.linkedRegistrations[key],
        },
      },
    })),
  updateDocumentStatus: (documentId, status, fileUri, fileName, fileSize, mimeType, fileTypeLabel) =>
    set((state) => {
      const exists = state.draft.documents.some((doc) => doc.id === documentId);
      const isPending = status === 'Pending';
      const updatedDocs = exists
        ? state.draft.documents.map((doc) =>
            doc.id === documentId
              ? {
                  ...doc,
                  status,
                  fileUri: isPending ? undefined : fileUri,
                  fileName: isPending ? undefined : fileName,
                  fileSize: isPending ? undefined : (fileSize || doc.fileSize),
                  mimeType: isPending ? undefined : (mimeType || doc.mimeType),
                  fileTypeLabel: isPending ? undefined : (fileTypeLabel || doc.fileTypeLabel),
                  backendDocumentId: isPending || fileUri !== doc.fileUri ? undefined : doc.backendDocumentId,
                }
              : doc
          )
        : [
            ...state.draft.documents,
            { id: documentId, name: documentId, category: 'Conditional Doc', required: true, status, fileUri, fileName, fileSize, mimeType, fileTypeLabel },
          ];
      const nextErrors = { ...state.fieldErrors };
      delete nextErrors[documentId];
      delete nextErrors.documentsChecklist;

      return {
        fieldErrors: nextErrors,
        draft: {
          ...state.draft,
          documents: updatedDocs,
        },
      };
    }),
  setStep: (currentStep) =>
    set((state) => ({
      editingStep: state.editingStep === currentStep ? state.editingStep : null,
      editingSection: state.editingStep === currentStep ? state.editingSection : null,
      draft: { ...state.draft, currentStep },
    })),
  startEditingStep: (step, section = null) =>
    set((state) => ({
      editingStep: step,
      editingSection: section ?? null,
      reviewEditInitialCompanyType: step === 0 ? state.draft.company.companyType : state.reviewEditInitialCompanyType,
      draft: { ...state.draft, currentStep: step },
    })),
  clearEditingStep: () => set({ editingStep: null, editingSection: null, reviewEditInitialCompanyType: null }),
  processPayment: (paymentMethod) =>
    set((state) => {
      const receipt: ApplicationReceipt = {
        applicationId: state.draft.id,
        companyName: state.draft.company.proposedName1,
        companyType: state.draft.company.companyType,
        appliedDate: new Date().toISOString().split("T")[0],
        totalAmount: state.draft.feeBreakdown.totalAmount,
        paymentStatus: 'Paid',
        paymentMethod,
        transactionId: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`,
      };

      const appStore = useApplicationStore.getState();
      appStore.clearCompanyRegistrationDraft?.();
      void appStore.loadApplications?.();

      return {
        draft: { ...state.draft, paymentStatus: 'Paid', status: 'Submitted', receipt },
      };
    }),
  applyReviewResponseSync: (review) =>
    set((state) => syncReviewResponseToDraftState(state.draft, review)),
  applyUploadedDocSync: (uploadedUiIds, documentRowId) =>
    set((state) => ({
      draft: {
        ...state.draft,
        documents: applyUploadedDocsToDraft(state.draft.documents, uploadedUiIds, documentRowId),
      },
    })),
  submitRegistrationSuccess: (appId, statusText) =>
    set((state) => {
      const { realId, dateStr } = finalizeSubmittedRegistrationState(state.draft, state.registrationId, appId, statusText);
      return { draft: { ...state.draft, id: realId, applicationNumber: realId, status: 'Submitted', createdAt: dateStr, currentStep: 7 }, editingStep: null, editingSection: null };
    }),
  setDraft: (newDraft) => set({ draft: sanitizeCompanyDraft(newDraft) }),
  resetRegistration: () =>
    set({
      registrationId: null,
      registeredOfficeId: null,
      draft: getInitialDraft(),
      fieldErrors: {},
      editingStep: null,
      editingSection: null,
      reviewEditInitialCompanyType: null,
      expandedDirectorId: null,
      activeDirectorDraft: null,
    }),
}));
