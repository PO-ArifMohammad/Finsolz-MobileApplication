import type { StoreApi } from "zustand";
import { logger } from "@/core/logging/logger";
import { businessLoanApiService } from "../services/businessLoanApiService";
import { homeLoanApiService } from "../services/homeLoanApiService";
import { machineryLoanApiService } from "../services/machineryLoanApiService";
import { msmeLoanApiService } from "../services/msmeLoanApiService";
import { personalLoanApiService } from "../services/personalLoanApiService";
import { projectFinanceLoanApiService } from "../services/projectFinanceLoanApiService";
import { propertyLoanApiService } from "../services/propertyLoanApiService";
import { vehicleLoanApiService } from "../services/vehicleLoanApiService";
import type { LoanSubmissionPayload } from "../services/loanSubmissionService";
import type { LoanDocumentUpload } from "../types/loanReview.types";
import type { LoansStoreState } from "./loansStore.types";

type DraftUploadActionKeys = "saveDraftApplication" | "uploadCurrentDocuments";

interface CategoryDraftHandler {
  label: string;
  buildPayload: (state: LoansStoreState) => LoanSubmissionPayload;
  saveDraft: (payload: LoanSubmissionPayload, currentDraftId: string | null) => Promise<string | null>;
  uploadDocuments: (
    draftId: string,
    uploads: LoanDocumentUpload[],
    state: LoansStoreState
  ) => Promise<void>;
}

const VALID_BUSINESS_DOC_IDS = new Set([
  "pan_card",
  "business_proof",
  "bank_statement",
  "project_quotation",
  "gst_certificate",
  "financial_statements",
  "udyam_certificate",
]);

/** The personal-loan draft save currently running, if any. */
let personalDraftSaveInFlight: Promise<string | null> | null = null;

async function uploadBusinessDocumentsSequentially(
  draftId: string,
  uploads: LoanDocumentUpload[]
): Promise<void> {
  await uploads.reduce<Promise<void>>(async (chain, doc) => {
    await chain;
    const docId = doc.documentId || doc.id;
    if (!VALID_BUSINESS_DOC_IDS.has(docId) || !doc.fileUri) return;
    try {
      await businessLoanApiService.uploadDocument(draftId, docId, doc);
    } catch (err) {
      logger.error(`[loansStore] Failed to upload draft document ${docId}:`, { error: err });
    }
  }, Promise.resolve());
}

const CATEGORY_DRAFT_HANDLERS: Record<string, CategoryDraftHandler> = {
  "business-loan": {
    label: "business loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      categoryId: "business-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => businessLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) => uploadBusinessDocumentsSequentially(draftId, uploads),
  },
  "personal-loan": {
    label: "personal loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      personalFormData: s.personalFormData,
      categoryId: "personal-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => personalLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) =>
      personalLoanApiService.uploadDocuments(draftId, uploads).then(() => undefined),
  },
  "home-loan": {
    label: "home loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      homeLoanFormData: s.homeLoanFormData,
      categoryId: "home-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => homeLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) =>
      homeLoanApiService.uploadDocuments(draftId, uploads).then(() => undefined),
  },
  "property-loan": {
    label: "property loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      propertyFormData: s.propertyFormData,
      categoryId: "property-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => propertyLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads, s) =>
      propertyLoanApiService
        .uploadDocuments(draftId, uploads, s.propertyFormData?.purpose)
        .then(() => undefined),
  },
  "vehicle-loan": {
    label: "vehicle loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      vehicleFormData: s.vehicleFormData,
      categoryId: "vehicle-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => vehicleLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) =>
      vehicleLoanApiService.uploadDocuments(draftId, uploads).then(() => undefined),
  },
  "machinery-loan": {
    label: "machinery loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      machineryFormData: s.machineryFormData,
      categoryId: "machinery-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => machineryLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) =>
      machineryLoanApiService.uploadDocuments(draftId, uploads).then(() => undefined),
  },
  "msme-loan": {
    label: "MSME loan",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      msmeFormData: s.msmeFormData,
      categoryId: "msme-loan",
      documents: [],
    }),
    saveDraft: (payload, draftId) => msmeLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) =>
      msmeLoanApiService.uploadDocuments(draftId, uploads).then(() => undefined),
  },
  "project-finance": {
    label: "project finance",
    buildPayload: (s) => ({
      kycData: s.kycData,
      businessFormData: s.businessFormData,
      projectFinanceFormData: s.projectFinanceFormData,
      categoryId: "project-finance",
      documents: [],
    }),
    saveDraft: (payload, draftId) =>
      projectFinanceLoanApiService.saveDraftApplication(payload, draftId),
    uploadDocuments: (draftId, uploads) =>
      projectFinanceLoanApiService.uploadDocuments(draftId, uploads).then(() => undefined),
  },
};

function resolveDraftHandler(categoryId?: string): CategoryDraftHandler | null {
  if (!categoryId) return CATEGORY_DRAFT_HANDLERS["business-loan"];
  return CATEGORY_DRAFT_HANDLERS[categoryId] ?? null;
}

/** Remote draft-save and document-upload actions across all loan categories. */
export function createDraftUploadActions(
  set: StoreApi<LoansStoreState>["setState"],
  get: StoreApi<LoansStoreState>["getState"]
): Pick<LoansStoreState, DraftUploadActionKeys> {
  return {
    saveDraftApplication: async () => {
      const state = get();
      const category = state.selectedCategory?.id;
      const handler = resolveDraftHandler(category);
      if (!handler) return null;

      // A second tap while a personal-loan save is still running joins it to prevent duplicates.
      if (category === "personal-loan" && personalDraftSaveInFlight) {
        return personalDraftSaveInFlight;
      }

      set({ isSavingDraft: true });
      const runSave = (async () => {
        try {
          const payload = handler.buildPayload(state);
          const draftId = await handler.saveDraft(payload, state.currentDraftId);
          set({ currentDraftId: draftId, isSavingDraft: false });
          return draftId;
        } catch (err) {
          logger.error(`[loansStore] Failed to save ${handler.label} draft:`, { error: err });
          set({ isSavingDraft: false });
          throw err;
        } finally {
          if (category === "personal-loan") {
            personalDraftSaveInFlight = null;
          }
        }
      })();

      if (category === "personal-loan") {
        personalDraftSaveInFlight = runSave;
      }
      return runSave;
    },

    uploadCurrentDocuments: async () => {
      const state = get();
      const handler = resolveDraftHandler(state.selectedCategory?.id);
      if (!handler) return false;

      set({ isSavingDraft: true });
      try {
        let draftId = state.currentDraftId;
        if (!draftId) {
          draftId = await get().saveDraftApplication();
        }
        if (!draftId) {
          set({ isSavingDraft: false });
          return false;
        }

        await handler.uploadDocuments(draftId, Object.values(state.uploadedDocuments), state);
        set({ isSavingDraft: false });
        return true;
      } catch (err) {
        set({ isSavingDraft: false });
        throw err;
      }
    },
  };
}
