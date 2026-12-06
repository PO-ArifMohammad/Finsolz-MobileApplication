import { useState, useRef, useEffect, useMemo } from "react";
import { Alert, type TextInputInstance, type ScrollViewInstance } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useAuthStore } from "@/store/authStore";
import { apiClient } from "@/core/api/apiClient";
import { validatePan } from "@/shared/validators/indianTaxValidators";
import {
  sanitizePanInput,
  validateField,
  validateRealTimeField,
  validateFormAddressLength,
  checkFormValidity,
  cleanFieldWhileTyping,
  cleanFieldOnCommit,
} from "./createProfileValidation";
import type { SignupForm, SignupErrors } from "./types";
import { formatSignupAddress, buildRegistrationProfile } from "./createProfile.helpers";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import {
  checkAndPromptBiometrics,
  executeEnableBiometric,
  executeNotNowBiometric,
} from "./createProfileBiometric";

export function useCreateProfile(
  currentStep: 1 | 2,
  setCurrentStep: (step: 1 | 2) => void
) {
  const router = useRouter();
  const params = useLocalSearchParams<{ customerType?: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { register, mobileNumber: storeMobileNumber } = useAuthStore();

  const nameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const dobRef = useRef<TextInputInstance>(null);
  const fatherSpouseRef = useRef<TextInputInstance>(null);
  const panRef = useRef<TextInputInstance>(null);
  const aadhaarRef = useRef<TextInputInstance>(null);
  const address1Ref = useRef<TextInputInstance>(null);
  const address2Ref = useRef<TextInputInstance>(null);
  const cityRef = useRef<TextInputInstance>(null);
  const pinRef = useRef<TextInputInstance>(null);
  const passcodeRef = useRef<TextInputInstance>(null);
  const confirmPasscodeRef = useRef<TextInputInstance>(null);

  const [showAddressLine2, setShowAddressLine2] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileErrors, setProfileErrors] = useState<SignupErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTermsState] = useState(false);

  const setAgreedToTerms: React.Dispatch<React.SetStateAction<boolean>> = (valOrFn) => {
    setAgreedToTermsState((prev) => {
      const next = typeof valOrFn === "function" ? valOrFn(prev) : valOrFn;
      if (next) {
        setProfileErrors((p) => {
          if (!p.terms) return p;
          const c = { ...p };
          delete c.terms;
          return c;
        });
      }
      return next;
    });
  };

  const handleAgreeLegal = () => {
    setAgreedToTermsState(true);
    setProfileErrors((p) => {
      if (!p.terms) return p;
      const c = { ...p };
      delete c.terms;
      return c;
    });
  };

  const fieldYOffsets = useRef<Record<string, number>>({});
  const skipNextFocusClearRef = useRef<keyof SignupErrors | null>(null);
  const [showGenderModal, setShowGenderModal] = useState(false);
  const [showStateModal, setShowStateModal] = useState(false);
  const [stateSearchQuery, setStateSearchQuery] = useState("");
  const [showBiometricModal, setShowBiometricModal] = useState(false);
  const [biometricType, setBiometricType] = useState("Fingerprint");
  const [pendingPostRegistrationRoute, setPendingPostRegistrationRoute] = useState<string | null>(null);

  const autoMobile = storeMobileNumber || "";
  const [form, setForm] = useState<SignupForm>({
    name: "",
    email: "",
    mobileNumber: autoMobile,
    gender: "",
    dob: "",
    fatherSpouseName: "",
    pan: "",
    aadhaar: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    pincode: "",
    state: "",
    password: "",
    confirmPassword: "",
    customerType: params.customerType || "",
  });

  const [lastCustomerType, setLastCustomerType] = useState(params.customerType);
  if (params.customerType && params.customerType !== lastCustomerType) {
    setLastCustomerType(params.customerType);
    setForm((p) => ({ ...p, customerType: params.customerType || "" }));
  }

  const [lastStoreMobile, setLastStoreMobile] = useState(storeMobileNumber);
  if (storeMobileNumber && storeMobileNumber !== lastStoreMobile) {
    setLastStoreMobile(storeMobileNumber);
    setForm((p) => ({ ...p, mobileNumber: storeMobileNumber }));
  }

  const [panVerified, setPanVerified] = useState(false);
  const [panVerifying, setPanVerifying] = useState(false);
  const panVerifySeqRef = useRef(0);

  const toSlashDate = (rawDob: string): string => {
    const clean = rawDob.trim();
    if (/^\d{2}-\d{2}-\d{4}$/.test(clean)) {
      return clean.replace(/-/g, "/");
    }
    return clean;
  };

  useEffect(() => {
    const cleanPan = form.pan.trim().toUpperCase();
    const cleanName = form.name.trim();
    const cleanDob = toSlashDate(form.dob);

    if (!validatePan(cleanPan) || !cleanName || !/^\d{2}\/\d{2}\/\d{4}$/.test(cleanDob)) {
      setPanVerified(false);
      setPanVerifying(false);
      return;
    }

    const seq = ++panVerifySeqRef.current;
    setPanVerified(false);
    setPanVerifying(true);

    const timer = setTimeout(() => {
      apiClient
        .post<boolean>("/api/v1/kyc/pan/verify", {
          pan: cleanPan,
          name_as_per_pan: cleanName,
          date_of_birth: cleanDob,
        })
        .then((valid) => {
          if (panVerifySeqRef.current !== seq) return;
          const ok = valid === true;
          setPanVerified(ok);
          setProfileErrors((prev) => {
            const next = { ...prev };
            if (ok) {
              delete next.pan;
            } else {
              next.pan = "PAN verification failed. Please check your PAN and Date of Birth.";
            }
            return next;
          });
        })
        .catch(() => {
          if (panVerifySeqRef.current !== seq) return;
          setPanVerified(false);
          setProfileErrors((prev) => ({
            ...prev,
            pan: "Could not verify PAN right now. Please check your details and try again.",
          }));
        })
        .finally(() => {
          if (panVerifySeqRef.current === seq) {
            setPanVerifying(false);
          }
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [form.pan, form.name, form.dob]);

  const isPanValid = panVerified;

  const handlePanChange = (text: string) => {
    updateForm("pan", sanitizePanInput(text, form.pan));
  };

  const updateForm = (key: keyof SignupForm, rawVal: string) => {
    const val = cleanFieldWhileTyping(key, rawVal);
    setForm((p) => ({ ...p, [key]: val }));

    const updatedForm = { ...form, [key]: val };
    const err = validateRealTimeField(
      key,
      val,
      updatedForm,
      updatedForm.mobileNumber || storeMobileNumber
    );

    setProfileErrors((prev) => {
      const next = { ...prev };
      if (err) {
        next[key] = err;
      } else {
        delete next[key];
      }
      if (key === "password" && updatedForm.confirmPassword) {
        if (val === updatedForm.confirmPassword) {
          delete next.confirmPassword;
        } else if (updatedForm.confirmPassword.length === 6) {
          next.confirmPassword = "Passcodes do not match";
        }
      } else if (key === "confirmPassword" && updatedForm.password) {
        if (val === updatedForm.password) {
          delete next.confirmPassword;
        } else if (val.length === 6) {
          next.confirmPassword = "Passcodes do not match";
        }
      }
      return next;
    });
  };

  const handleBlur = (key: keyof SignupForm) => {
    const committed = cleanFieldOnCommit(key, form[key]);
    if (committed !== form[key]) setForm((p) => ({ ...p, [key]: committed }));
    const err = validateField(
      key,
      committed,
      form.mobileNumber || storeMobileNumber,
      form.password
    );
    setProfileErrors((p) => {
      const next = { ...p };
      if (err) {
        next[key] = err;
      } else {
        delete next[key];
      }
      return next;
    });
  };

  const fieldOrder: { key: keyof SignupForm; ref?: React.RefObject<TextInputInstance | null> }[] = [
    { key: "name", ref: nameRef },
    { key: "email", ref: emailRef },
    { key: "gender" },
    { key: "dob", ref: dobRef },
    { key: "fatherSpouseName", ref: fatherSpouseRef },
    { key: "pan", ref: panRef },
    { key: "aadhaar", ref: aadhaarRef },
    { key: "addressLine1", ref: address1Ref },
    { key: "addressLine2", ref: address2Ref },
    { key: "city", ref: cityRef },
    { key: "pincode", ref: pinRef },
    { key: "state" },
    { key: "password", ref: passcodeRef },
    { key: "confirmPassword", ref: confirmPasscodeRef },
  ];

  const handleFocus = (key: keyof SignupForm) => {
    if (skipNextFocusClearRef.current === key) {
      skipNextFocusClearRef.current = null;
      return;
    }
    setProfileErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleDobChange = (text: string) => {
    updateForm("dob", text);
  };

  const isFormValid = useMemo(() => {
    return checkFormValidity(
      form,
      agreedToTerms,
      form.mobileNumber || storeMobileNumber
    );
  }, [form, agreedToTerms, storeMobileNumber]);

  const handleProceedToRegistration = () => {
    if (!form.customerType) {
      Alert.alert("Account Type Required", "Please select an account type to continue.");
      return;
    }
    setCurrentStep(2);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleBack = () => {
    if (currentStep === 2) {
      setCurrentStep(1);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else {
      router.back();
    }
  };

  const executeRegistrationRequest = async () => {
    setProfileLoading(true);
    const fullAddress = formatSignupAddress(form);

    try {
      const res = await register(
        buildRegistrationProfile(form, fullAddress, storeMobileNumber),
        form.password.trim(),
        true
      );
      setProfileLoading(false);
      if (res.success) {
        const authState = useAuthStore.getState();
        const registeredMobile = authState.mobileNumber || form.mobileNumber || storeMobileNumber;
        const pendingRoute = authState.pendingServiceRoute;
        authState.setPendingServiceRoute(null);
        await checkAndPromptBiometrics({
          destination: pendingRoute || "/(main)/home",
          mobile: registeredMobile,
          setBiometricType,
          setPendingRoute: setPendingPostRegistrationRoute,
          setShowModal: setShowBiometricModal,
          navigate: router.replace,
        });
      } else if (res.requiresReverification) {
        Alert.alert("Verification expired", res.error || "Please verify your mobile number again.");
        router.replace("/(auth)/login");
      } else {
        showRegistrationError(res.error || "Failed to create account. Please try again.");
      }
    } catch (err) {
      setProfileLoading(false);
      showRegistrationError(getErrorMessage(err) || "An unexpected error occurred during registration.");
    }
  };

  const showRegistrationError = (message: string) => {
    const lower = message.toLowerCase();
    const targetField: { key: keyof SignupErrors; ref?: React.RefObject<TextInputInstance | null> } | null =
      lower.includes("email")
        ? { key: "email", ref: emailRef }
        : lower.includes("pan")
          ? { key: "pan", ref: panRef }
          : lower.includes("aadhaar")
            ? { key: "aadhaar", ref: aadhaarRef }
            : null;

    if (targetField) {
      setProfileErrors((prev) => ({ ...prev, [targetField.key]: message }));
      const y = fieldYOffsets.current[targetField.key];
      if (y !== undefined) {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 70), animated: true });
      }
      if (targetField.ref?.current) {
        skipNextFocusClearRef.current = targetField.key;
        setTimeout(() => targetField.ref?.current?.focus(), 150);
      }
      return;
    }

    Alert.alert("Registration Error", message);
  };

  const submitValidatedForm = () => {
    const errs: SignupErrors = fieldOrder.reduce<SignupErrors>(
      (acc, item) => {
        const err = validateField(
          item.key,
          form[item.key],
          form.mobileNumber || storeMobileNumber,
          form.password
        );
        return err ? { ...acc, [item.key]: err } : acc;
      },
      agreedToTerms
        ? {}
        : { terms: "Please accept the Terms & Conditions and Privacy Policy to continue." }
    );

    const addressTooLong = validateFormAddressLength(form);
    if (addressTooLong && !errs.addressLine1) errs.addressLine1 = addressTooLong;

    if (!errs.pan && !panVerified) {
      errs.pan = panVerifying
        ? "Verifying PAN details, please wait..."
        : "PAN verification failed. Please check your PAN and Date of Birth.";
    }

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      const firstInvalid = fieldOrder.find((item) => Boolean(errs[item.key]));
      if (firstInvalid) {
        const y = fieldYOffsets.current[firstInvalid.key];
        y !== undefined && scrollRef.current?.scrollTo({ y: Math.max(0, y - 70), animated: true });
        firstInvalid.ref?.current && setTimeout(() => firstInvalid.ref?.current?.focus(), 150);
      } else if (errs.terms) {
        scrollRef.current?.scrollToEnd({ animated: true });
      }
    } else {
      executeRegistrationRequest();
    }
  };

  const handleFinalRegistration = async () => {
    if (!form.customerType) {
      Alert.alert("Account Type Required", "Please select an account type.");
      setCurrentStep(1);
    } else {
      submitValidatedForm();
    }
  };

  const handleEnableBiometric = () =>
    executeEnableBiometric(
      pendingPostRegistrationRoute,
      setShowBiometricModal,
      router.replace,
      form.mobileNumber || storeMobileNumber
    );

  const handleNotNowBiometric = () =>
    executeNotNowBiometric(pendingPostRegistrationRoute, setShowBiometricModal, router.replace);

  const setFieldOffset = (key: string, y: number) => {
    fieldYOffsets.current[key] = y;
  };

  return {
    form, updateForm, handlePanChange, handleDobChange, handleBlur, handleFocus,
    profileErrors, profileLoading, isFormValid, handleProceedToRegistration,
    handleFinalRegistration, handleBack, showPassword, setShowPassword,
    showConfirmPassword, setShowConfirmPassword, agreedToTerms, setAgreedToTerms,
    agreedToPrivacy: agreedToTerms, setAgreedToPrivacy: setAgreedToTerms,
    handleAgreeLegal, showAddressLine2, setShowAddressLine2, setFieldOffset,
    scrollRef, nameRef, emailRef, dobRef, fatherSpouseRef, panRef, aadhaarRef,
    address1Ref, address2Ref, cityRef, pinRef, passcodeRef, confirmPasscodeRef,
    showGenderModal, setShowGenderModal, showStateModal, setShowStateModal,
    stateSearchQuery, setStateSearchQuery, showBiometricModal, biometricType,
    handleEnableBiometric, handleNotNowBiometric, isPanValid, panVerifying,
  };
}
