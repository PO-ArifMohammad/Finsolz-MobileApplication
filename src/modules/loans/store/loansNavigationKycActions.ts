import type { StoreApi } from "zustand";
import { authStorage } from "@/modules/authentication/services/authStorage";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import { isProfileComplete } from "@/shared/guards/serviceAccess";
import { removeEmoji } from "@/shared/utils/emojiFilter";
import { resolveLoanCategory } from "../constants/loanCategories";
import { getLoanEntryStep } from "../constants/loanFlow";
import { loanKycService } from "../services/loanKycService";
import { validateLoanKyc } from "../validation/loanKycValidation";
import type { LoanKycData, LoanKycErrors } from "../types/loanKyc.types";
import {
  createInitialKycData,
  createResettableLoanSections,
  type LoansStoreState,
} from "./loansStore.types";

type NavigationKycActionKeys =
  | "selectCategory"
  | "selectLoanProduct"
  | "setActiveStep"
  | "editFromReview"
  | "advanceTo"
  | "retreatTo"
  | "setKycField"
  | "setCurrentAddressField"
  | "setPermanentAddressField"
  | "setPermanentSameAsCurrent"
  | "setConsent"
  | "populateFromUserProfile"
  | "validateForm"
  | "clearKycErrors"
  | "resetKycData";

const LOCKED_PROFILE_FIELDS = ["fullName", "mobile", "email", "pan", "aadhaar", "dob"];

function checkCustomerProfileComplete(): boolean {
  const authState = useAuthStore.getState();
  const storageUser = authStorage.getUser();
  return isProfileComplete({
    profileCompleted: authState.profileCompleted,
    isExistingUser: authState.isExistingUser,
    customerExists: authState.customerExists,
    customer: authState.customer || (storageUser as any),
    authenticatedUser: authState.authenticatedUser || (storageUser as any),
  });
}

function buildPreservedLockedKyc(kycData: LoanKycData): Partial<LoanKycData> {
  return {
    fullName: kycData.fullName,
    mobile: kycData.mobile,
    email: kycData.email,
    pan: kycData.pan,
    aadhaar: kycData.aadhaar,
    dob: kycData.dob,
    currentAddress: { ...kycData.currentAddress },
    permanentAddress: { ...kycData.permanentAddress },
    isPermanentSameAsCurrent: kycData.isPermanentSameAsCurrent,
    isProfilePrefilled: kycData.isProfilePrefilled,
    isProfileLocked: true,
  };
}

function normalizeIsoDob(rawDob: string): string {
  if (!rawDob) return rawDob;
  const apiFormat = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDob.trim());
  return apiFormat ? `${apiFormat[3]}-${apiFormat[2]}-${apiFormat[1]}` : rawDob;
}

function splitProfileAddress(line1: string, line2: string): { houseNumber: string; street: string } {
  if (line2 || !line1) return { houseNumber: line1, street: line2 };
  const parts = line1.split(/,|\n/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    return { houseNumber: parts[0], street: parts.slice(1).join(", ") };
  }
  return { houseNumber: line1, street: line1 };
}

/** Category selection, step navigation, and KYC identity actions for the loans store. */
export function createNavigationKycActions(
  set: StoreApi<LoansStoreState>["setState"],
  get: StoreApi<LoansStoreState>["getState"]
): Pick<LoansStoreState, NavigationKycActionKeys> {
  return {
    selectCategory: (category) =>
      set((state) => {
        const isDifferentLoan = state.selectedCategory?.id !== category.id;
        const profileComplete = checkCustomerProfileComplete();
        const isLocked = state.isProfileLocked || state.kycData.isProfileLocked || profileComplete;
        const preservedProfile = isLocked ? buildPreservedLockedKyc(state.kycData) : null;

        return {
          selectedCategory: category,
          pendingCategory: null,
          activeStep: getLoanEntryStep(category.id),
          returnToReview: false,
          isProfileLocked: isLocked,
          ...(isDifferentLoan
            ? {
                ...createResettableLoanSections(),
                kycData: preservedProfile
                  ? { ...createInitialKycData(), ...preservedProfile }
                  : createInitialKycData(),
              }
            : null),
        };
      }),

    selectLoanProduct: (productId) => {
      const resolved = resolveLoanCategory(productId);
      if (!resolved) return false;

      if (!checkCustomerProfileComplete()) {
        set({
          pendingCategory: resolved.category,
          selectedCategory: resolved.category,
        });
        if (resolved.loanType) get().setLoanType(resolved.loanType);
        useAuthStore.getState().openCompleteProfileModal(`/service/loans?category=${productId}`);
        return false;
      }

      get().populateFromUserProfile();
      get().selectCategory(resolved.category);
      if (resolved.loanType) get().setLoanType(resolved.loanType);
      return true;
    },

    setActiveStep: (step) => set({ activeStep: step }),

    editFromReview: (step) => set({ activeStep: step, returnToReview: true }),

    advanceTo: (nextStep) =>
      set((state) => {
        const completedSteps = Array.from(new Set([...state.completedSteps, state.activeStep]));
        return state.returnToReview || nextStep === "review"
          ? { activeStep: "review", returnToReview: false, reviewErrors: {}, completedSteps }
          : { activeStep: nextStep, completedSteps };
      }),

    retreatTo: (previousStep) =>
      set((state) =>
        state.returnToReview
          ? { activeStep: "review", returnToReview: false }
          : { activeStep: previousStep }
      ),

    setKycField: (field, value) =>
      set((state) => {
        const isLocked = state.isProfileLocked || state.kycData.isProfileLocked;
        if (isLocked && LOCKED_PROFILE_FIELDS.includes(field as string)) return state;
        const cleanValue = (
          typeof value === "string" ? removeEmoji(value) : value
        ) as LoanKycData[typeof field];
        const nextErrors = { ...state.kycErrors };
        delete nextErrors[field as keyof LoanKycErrors];
        return {
          kycData: { ...state.kycData, [field]: cleanValue },
          kycErrors: nextErrors,
        };
      }),

    setCurrentAddressField: (field, value) =>
      set((state) => {
        if (state.isProfileLocked || state.kycData.isProfileLocked) return state;
        const cleanValue = removeEmoji(value);
        const updatedCurrent = { ...state.kycData.currentAddress, [field]: cleanValue };
        const nextErrors = { ...state.kycErrors };
        delete nextErrors[`currentAddress.${field}` as keyof LoanKycErrors];
        return {
          kycData: {
            ...state.kycData,
            currentAddress: updatedCurrent,
            permanentAddress: state.kycData.isPermanentSameAsCurrent
              ? { ...updatedCurrent }
              : state.kycData.permanentAddress,
          },
          kycErrors: nextErrors,
        };
      }),

    setPermanentAddressField: (field, value) =>
      set((state) => {
        if (state.isProfileLocked || state.kycData.isProfileLocked) return state;
        const cleanValue = removeEmoji(value);
        const nextErrors = { ...state.kycErrors };
        delete nextErrors[`permanentAddress.${field}` as keyof LoanKycErrors];
        return {
          kycData: {
            ...state.kycData,
            permanentAddress: { ...state.kycData.permanentAddress, [field]: cleanValue },
          },
          kycErrors: nextErrors,
        };
      }),

    setPermanentSameAsCurrent: (isSame) =>
      set((state) => {
        if (state.isProfileLocked || state.kycData.isProfileLocked) return state;
        return {
          kycData: {
            ...state.kycData,
            isPermanentSameAsCurrent: isSame,
            permanentAddress: isSame
              ? { ...state.kycData.currentAddress }
              : state.kycData.permanentAddress,
          },
        };
      }),

    setConsent: (consent) =>
      set((state) => {
        const nextErrors = { ...state.kycErrors };
        if (consent) delete nextErrors.consentGiven;
        return {
          kycData: { ...state.kycData, consentGiven: consent },
          kycErrors: nextErrors,
        };
      }),

    populateFromUserProfile: () => {
      try {
        const authState = useAuthStore.getState();
        const storageUser = authStorage.getUser();
        const profile = (authState.customer || authState.authenticatedUser || storageUser) as Record<string, string> | null;
        if (!profile) return;

        const isComplete = checkCustomerProfileComplete();
        const pan = (profile.pan || profile.panNumber || "").toUpperCase();
        const aadhaar = profile.aadhaar || profile.aadhaarNumber || "";
        const name = profile.name || profile.fullName || "";
        const mobile = profile.mobileNumber || profile.mobile || "";
        const email = profile.email || "";
        const normalizedDob = normalizeIsoDob(profile.dob || profile.dateOfBirth || "");
        const { houseNumber, street } = splitProfileAddress(
          profile.addressLine1 || profile.address || "",
          profile.addressLine2 || ""
        );
        const city = profile.city || "";
        const state = profile.state || "";
        const pincode = profile.pincode || profile.pinCode || "";
        const hasProfileData = Boolean(name || mobile || pan || aadhaar);

        set((prev) => {
          const nextCurrent = {
            houseNumber: houseNumber || prev.kycData.currentAddress.houseNumber,
            street: street || prev.kycData.currentAddress.street,
            city: city || prev.kycData.currentAddress.city,
            state: state || prev.kycData.currentAddress.state,
            pincode: pincode || prev.kycData.currentAddress.pincode,
          };
          return {
            isProfileLocked: isComplete ? true : prev.isProfileLocked,
            kycStatus: "not_connected",
            kycData: {
              ...prev.kycData,
              fullName: name || prev.kycData.fullName,
              mobile: mobile || prev.kycData.mobile,
              email: email || prev.kycData.email,
              pan: pan || prev.kycData.pan,
              aadhaar: aadhaar || prev.kycData.aadhaar,
              dob: normalizedDob || prev.kycData.dob,
              currentAddress: nextCurrent,
              permanentAddress: prev.kycData.isPermanentSameAsCurrent
                ? { ...nextCurrent }
                : prev.kycData.permanentAddress,
              isProfilePrefilled: hasProfileData || prev.kycData.isProfilePrefilled,
              isProfileLocked: isComplete ? true : prev.kycData.isProfileLocked,
            },
          };
        });
      } catch {
        // Graceful fallback
      }
    },

    validateForm: () => {
      const requirements = loanKycService.getProviderRequirements(get().selectedCategory?.id);
      const { isValid, errors } = validateLoanKyc(get().kycData, requirements);
      set({ kycErrors: errors });
      return isValid;
    },

    clearKycErrors: () => set({ kycErrors: {} }),
    resetKycData: () => set({ kycData: createInitialKycData(), kycErrors: {} }),
  };
}
