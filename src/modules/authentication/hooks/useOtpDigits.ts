import { useCallback, useEffect, useRef, useState } from "react";
import type { TextInput } from "react-native";
import { logger } from "@/core/logging/logger";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import {
  backspaceInEmptyBox,
  digitsFromOtp,
  editDigit,
  firstEmptyIndex,
  joinDigits,
  OTP_LENGTH,
  resolveDigits,
  type DigitEdit,
  type OtpDigits,
} from "./otpDigits";

interface UseOtpDigitsOptions {
  /** The OTP held by the parent (auth store). */
  otp: string;
  onChangeOtp: (otp: string) => void;
  /** While true (server lockout) no edit is applied. */
  locked: boolean;
  /** If false, suppresses the automatic keyboard focus on mount. Defaults to true. */
  autoFocus?: boolean;
  /** Optional callback fired once when SMS autofill or multi-digit paste completes all 6 digits. */
  onAutoFillComplete?: (code: string) => void;
}

/**
 * State and handlers for six individually editable OTP boxes.
 */
export function useOtpDigits({
  otp,
  onChangeOtp,
  locked,
  autoFocus = true,
  onAutoFillComplete,
}: UseOtpDigitsOptions) {
  const [edited, setEdited] = useState<OtpDigits>(() => digitsFromOtp(otp));
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const refs = useRef<(TextInput | null)[]>([]);

  const digits = resolveDigits(edited, otp);

  const focusBox = useCallback((index: number) => {
    try {
      refs.current[index]?.focus();
    } catch (error) {
      logger.debug("[useOtpDigits] Focus box failed", { index, error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    if (!autoFocus) return undefined;
    const t = setTimeout(() => focusBox(0), 100);
    return () => clearTimeout(t);
  }, [autoFocus, focusBox]);

  const commit = (edit: DigitEdit, notifyComplete = false) => {
    setEdited(edit.digits);
    const nextCode = joinDigits(edit.digits);
    onChangeOtp(nextCode);
    focusBox(edit.focusIndex);
    if (notifyComplete && nextCode.length === OTP_LENGTH && onAutoFillComplete) {
      try {
        onAutoFillComplete(nextCode);
      } catch (error) {
        logger.warn("[useOtpDigits] Auto-complete callback error", { error: getErrorMessage(error) });
      }
    }
  };

  const handleChangeText = (index: number, text: string) => {
    if (locked) return;
    try {
      const wasIncomplete = digits.some((d) => d === "");
      const isBulkInput = text.replace(/\D/g, "").length >= OTP_LENGTH;
      commit(editDigit(digits, index, text), wasIncomplete && isBulkInput);
    } catch (error) {
      logger.warn("[useOtpDigits] Failed handling OTP input change", { error: getErrorMessage(error) });
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (locked || key !== "Backspace") return;
    try {
      const edit = backspaceInEmptyBox(digits, index);
      if (edit) commit(edit, false);
    } catch (error) {
      logger.debug("[useOtpDigits] Backspace handling error", { error: getErrorMessage(error) });
    }
  };

  return {
    digits,
    /** The box drawn as current: the focused one, else the next one to fill. */
    currentIndex: focusedIndex ?? firstEmptyIndex(digits),
    setBoxRef: (index: number) => (node: TextInput | null) => {
      refs.current[index] = node;
    },
    focusBox,
    handleChangeText,
    handleKeyPress,
    handleFocus: (index: number) => setFocusedIndex(index),
    handleBlur: (index: number) => setFocusedIndex((current) => (current === index ? null : current)),
  };
}
