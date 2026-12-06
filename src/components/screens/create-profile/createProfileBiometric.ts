import { Keyboard } from "react-native";
import { useAuthStore } from "@/store/authStore";
import { biometricService } from "@/modules/authentication/services/biometricService";
import { toHref } from "@/shared/utils/navigation";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import { logger } from "@/core/logging/logger";

export interface BiometricHandlerParams {
  destination: string;
  mobile?: string;
  setBiometricType: (type: string) => void;
  setPendingRoute: (route: string) => void;
  setShowModal: (show: boolean) => void;
  navigate: (href: any) => void;
}

export async function checkAndPromptBiometrics({
  destination,
  mobile,
  setBiometricType,
  setPendingRoute,
  setShowModal,
  navigate,
}: BiometricHandlerParams): Promise<void> {
  try {
    const hasHardware = await biometricService.checkHardwareSupport();
    const isEnrolled = await biometricService.checkEnrollment();
    const storeState = useAuthStore.getState();
    const activeMobile =
      mobile?.replace(/\D/g, "") ||
      storeState.mobileNumber ||
      storeState.authenticatedUser?.mobileNumber ||
      undefined;
    const isAlreadyEnabled = await biometricService.isBiometricEnabled(activeMobile);

    if (hasHardware && isEnrolled && !isAlreadyEnabled) {
      const typeLabel = await biometricService.getBiometricTypeLabel();
      Keyboard.dismiss();
      setBiometricType(typeLabel);
      setPendingRoute(destination);
      setShowModal(true);
      return;
    }
  } catch (bioCheckErr) {
    logger.warn("Biometric check error during registration", { error: getErrorMessage(bioCheckErr) });
  }
  navigate(toHref(destination));
}

export async function executeEnableBiometric(
  pendingRoute: string | null,
  setShowModal: (show: boolean) => void,
  navigate: (href: any) => void,
  mobile?: string
): Promise<void> {
  setShowModal(false);
  try {
    const authRes = await biometricService.authenticate();
    if (authRes.success) {
      await useAuthStore.getState().setBiometricEnabled(true, mobile);
    }
  } catch (bioAuthErr) {
    logger.warn("Biometric authentication error", { error: getErrorMessage(bioAuthErr) });
  }
  navigate(toHref(pendingRoute || "/(main)/home"));
}

export function executeNotNowBiometric(
  pendingRoute: string | null,
  setShowModal: (show: boolean) => void,
  navigate: (href: any) => void
): void {
  setShowModal(false);
  navigate(toHref(pendingRoute || "/(main)/home"));
}
