import { Alert } from 'react-native';
import { companyRegistrationV1Api } from '../services/companyRegistrationV1Api';
import {
  buildStep0CreatePayload,
  buildStepUpdatePayload,
  toNumericBackendId,
  type ReviewResponseV1,
} from '../services/companyRegistrationV1Mappers';
import { useCompanyRegistrationStore } from '../store/companyRegistrationSlice';
import { showCompanyRegistrationErrorAlert } from '../utils/companyRegistrationError';
import type { CompanyType } from '../types/company.types';

export interface CompanyRegistrationSubmitResult {
  applicationId: string;
  applicationNumber: string;
  status: string;
}

const ensureBackendRegistrationId = async (): Promise<number> => {
  const state = useCompanyRegistrationStore.getState();
  const existingNumeric = toNumericBackendId(state.registrationId);
  if (existingNumeric) return existingNumeric;

  const created = await companyRegistrationV1Api.createDraft(
    buildStep0CreatePayload(state.draft, state.registrationId),
  );
  useCompanyRegistrationStore.getState().applyReviewResponseSync(created);
  return created.application.id;
};

/**
 * Persists a completed Company Registration wizard step to Backend V1 using Bearer auth.
 * - Step 0 initial: POST /api/v1/company-registrations
 * - Step 0 edit or Steps 1..4: PUT /api/v1/company-registrations/{id}
 * - Step 5: DELETE removed docs + POST multipart uploads for 5 mapped types + PUT currentStep
 */
export async function persistCompanyRegistrationStep(
  step: number,
  nextStep: number,
): Promise<ReviewResponseV1> {
  const initialState = useCompanyRegistrationStore.getState();
  const existingNumeric = toNumericBackendId(initialState.registrationId);

  if (step === 0) {
    const response =
      existingNumeric && nextStep === 6
        ? await companyRegistrationV1Api.updateSection(
            existingNumeric,
            buildStepUpdatePayload(0, initialState.draft, nextStep),
          )
        : await companyRegistrationV1Api.createDraft(
            buildStep0CreatePayload(initialState.draft, initialState.registrationId),
          );
    useCompanyRegistrationStore.getState().applyReviewResponseSync(response);
    return response;
  }

  const regId = await ensureBackendRegistrationId();

  if (step === 5) {
    const latestDraft = useCompanyRegistrationStore.getState().draft;
    const syncResult = await companyRegistrationV1Api.syncStep5Documents(
      regId,
      latestDraft.documents,
      nextStep,
    );
    useCompanyRegistrationStore.getState().applyReviewResponseSync(syncResult.review);
    if (syncResult.uploadedUiIds.length > 0) {
      useCompanyRegistrationStore
        .getState()
        .applyUploadedDocSync(syncResult.uploadedUiIds, syncResult.documentsDto?.id);
    }
    return syncResult.review;
  }

  const latestDraft = useCompanyRegistrationStore.getState().draft;
  const payload = buildStepUpdatePayload(step, latestDraft, nextStep);
  const review = await companyRegistrationV1Api.updateSection(regId, payload);
  useCompanyRegistrationStore.getState().applyReviewResponseSync(review);
  return review;
}

/**
 * Persists final Review step state and submits the Company Registration via Backend V1.
 * Bootstraps earlier sections first if resuming a legacy local draft without a numeric DB ID.
 */
export async function submitCompanyRegistrationV1(): Promise<CompanyRegistrationSubmitResult> {
  const state = useCompanyRegistrationStore.getState();
  const hadNumericId = Boolean(toNumericBackendId(state.registrationId));
  const regId = await ensureBackendRegistrationId();

  if (!hadNumericId) {
    const latest = useCompanyRegistrationStore.getState().draft;
    await [1, 2, 3, 4].reduce<Promise<unknown>>(
      (chain, s) =>
        chain.then(() =>
          companyRegistrationV1Api.updateSection(
            regId,
            buildStepUpdatePayload(s, useCompanyRegistrationStore.getState().draft, 6),
          ),
        ),
      Promise.resolve(),
    );
    await companyRegistrationV1Api.syncStep5Documents(regId, latest.documents, 6);
  } else {
    const preSubmitReview = await companyRegistrationV1Api.updateSection(
      regId,
      buildStepUpdatePayload(6, useCompanyRegistrationStore.getState().draft, 6),
    );
    useCompanyRegistrationStore.getState().applyReviewResponseSync(preSubmitReview);
  }

  const submitted = await companyRegistrationV1Api.submitRegistration(regId);
  const submittedReview = (submitted as unknown as { application?: ReviewResponseV1['application'] }).application;
  if (submittedReview?.id) {
    useCompanyRegistrationStore.getState().applyReviewResponseSync(submitted as unknown as ReviewResponseV1);
  }

  const appId = String(submitted?.applicationId ?? submitted?.id ?? submittedReview?.id ?? regId);
  const appNumber = submitted?.applicationNumber || submittedReview?.applicationNumber || appId;
  const status = submitted?.status || submittedReview?.status || 'SUBMITTED';

  return {
    applicationId: appId,
    applicationNumber: appNumber,
    status,
  };
}

/** Looks up an existing submitted registration after a 409 conflict. Returns resolved applicationNumber or null. */
export async function resolveConflictApplicationNumberV1(): Promise<string | null> {
  const { draft, registrationId } = useCompanyRegistrationStore.getState();
  const existing = await companyRegistrationV1Api.findExistingSubmittedMatch(draft, registrationId);
  if (existing && (existing.applicationNumber || existing.id)) {
    return existing.applicationNumber || `CR-${existing.id}`;
  }
  return null;
}

/** Shows validation alerts for step validation failures cleanly outside the screen component. */
export function showStepValidationAlert(step: number, fieldErrors: Record<string, string>): void {
  if (step === 5) {
    const missingList = Object.values(fieldErrors).filter(Boolean);
    const alertMsg =
      missingList.length === 1
        ? missingList[0]
        : `Please upload the required documents:\n• ${missingList.join('\n• ')}`;
    Alert.alert('Missing Documents', alertMsg);
    return;
  }
  const firstErrorMessage = Object.values(fieldErrors).find((msg) => !!msg);
  Alert.alert('Incomplete Section', firstErrorMessage || 'Please fill all required fields correctly before proceeding.');
}

/** Shows existing-application conflict dialog when backend returns 409 on submit. */
export function showExistingApplicationAlert(onViewExisting: () => void): void {
  Alert.alert(
    'Existing Application Found',
    'An application with these details already exists. Please review your existing application.',
    [
      { text: 'View Existing Application', onPress: onViewExisting },
      { text: 'OK', style: 'cancel' },
    ],
  );
}

/** Executes complete fresh start when Company Type is changed from Review Edit. */
export async function executeCompanyTypeResetFlow(
  newType: CompanyType,
  setSubmitting: (val: boolean) => void,
  submittingRef: { current: boolean },
): Promise<void> {
  submittingRef.current = true;
  setSubmitting(true);
  try {
    useCompanyRegistrationStore.getState().resetForNewCompanyType(newType);
    await persistCompanyRegistrationStep(0, 1);
  } catch (err: unknown) {
    showCompanyRegistrationErrorAlert(err);
  } finally {
    submittingRef.current = false;
    setSubmitting(false);
  }
}
