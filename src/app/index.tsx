import { useEffect, useState, useRef } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useAuthStore } from "@/store/authStore";
import { LandingScreen } from "@/components/landing/LandingScreen";
import { biometricService } from "@/modules/authentication/services/biometricService";
import { passcodeService } from "@/modules/authentication/services/passcodeService";
import { authStorage } from "@/modules/authentication/services/authStorage";
import { authService } from "@/modules/authentication/services/authService";
import { registrationProgressService } from "@/modules/authentication/services/registrationProgressService";
import { recoverIncompleteRegistration } from "@/modules/authentication/services/launchRegistrationRecovery";
import { logger } from "@/core/logging/logger";
import { styles } from "@/styles/app/index.styles";

export default function Index() {
  const router = useRouter();
  const [isInitializing, setIsInitializing] = useState(true);
  const hasTriggeredLaunch = useRef(false);
  const hasNavigated = useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function handleAppLaunch() {
      if (hasTriggeredLaunch.current) return;
      hasTriggeredLaunch.current = true;

      try {
        // Wait for persisted auth data before deciding which launch flow to show.
        await authStorage.initAsync();

        const session = authStorage.getSession();
        const activeMobile = session?.activeMobile;
        const user = activeMobile ? authStorage.getUserByMobile(activeMobile) : null;
        const isAuthed = Boolean(session?.isLoggedIn && activeMobile && user);

        // Browse-first OTP session before profile creation: keep the user signed in to view the app
        // unless the server confirms registration was already completed elsewhere.
        if (isAuthed && user && user.registrationCompleted === false) {
          const checkRes = await Promise.race([
            authService.checkUser(user.mobileNumber).catch(() => null),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
          ]);
          if (checkRes?.success && checkRes.customerExists) {
            authStorage.clearSession();
            await registrationProgressService.clear().catch(() => {});
            useAuthStore.setState({
              isLoggedIn: false,
              mobileNumber: user.mobileNumber,
              customerExists: true,
              isExistingUser: true,
              profileCompleted: true,
              hasPasscode: true,
              authFlowState: "PASSCODE_LOGIN",
              passcode: "",
              otp: "",
              error: null,
            });
            if (!hasNavigated.current) {
              hasNavigated.current = true;
              router.replace("/(auth)/login");
            }
            return;
          }

          authStorage.saveSession({
            isLoggedIn: true,
            activeMobile: user.mobileNumber,
            lastLoginAt: session?.lastLoginAt || new Date().toISOString(),
          });
          useAuthStore.getState().syncFromDevAuth();
          if (!hasNavigated.current) {
            hasNavigated.current = true;
            router.replace("/(main)/home");
          }
          return;
        }

        // An unauthenticated launch with leftover registration progress or placeholder user
        // resumes or restarts rather than entering Home without an active session.
        const recovery = await recoverIncompleteRegistration(user, activeMobile);
        if (recovery) {
          if (recovery.kind === "PASSCODE_LOGIN") {
            useAuthStore.setState({
              isLoggedIn: false,
              mobileNumber: recovery.mobile,
              customerExists: true,
              isExistingUser: true,
              profileCompleted: true,
              hasPasscode: true,
              authFlowState: "PASSCODE_LOGIN",
              passcode: "",
              otp: "",
              error: null,
            });
            if (!hasNavigated.current) {
              hasNavigated.current = true;
              router.replace("/(auth)/login");
            }
            return;
          }

          if (recovery.kind === "RESUME_PROFILE") {
            useAuthStore.setState({
              isLoggedIn: false,
              mobileNumber: recovery.mobile,
              customerExists: false,
              isExistingUser: false,
              profileCompleted: false,
              hasPasscode: false,
              authFlowState: "ENTER_MOBILE",
              passcode: "",
              otp: "",
              error: null,
            });
            if (!hasNavigated.current) {
              hasNavigated.current = true;
              router.replace("/(auth)/createprofile");
            }
            return;
          }

          // Incomplete registration / uncreated account / RESTART:
          // User did NOT create the account: NEVER ask for passcode.
          // Show the previously entered number and ask for OTP / mobile input.
          const resumeMobile = activeMobile || user?.mobileNumber || "";
          useAuthStore.setState({
            isLoggedIn: false,
            mobileNumber: resumeMobile,
            customerExists: false,
            isExistingUser: false,
            profileCompleted: false,
            hasPasscode: false,
            authFlowState: "ENTER_MOBILE",
            passcode: "",
            otp: "",
            error: null,
          });
          if (!hasNavigated.current) {
            hasNavigated.current = true;
            router.replace("/(auth)/login");
          }
          return;
        }

        if (isAuthed && user && user.registrationCompleted !== false) {
          // Sync profile in background if available
          useAuthStore.getState().fetchAndSyncProfile(user.mobileNumber).catch((err) => {
            logger.debug("[AppLaunch] Background profile fetch fallback", { error: err });
          });

          // Step 1: Returning users with enrolled biometrics start at Welcome Back.
          let isBioEnabled = false;
          try {
            isBioEnabled = await Promise.race([
              biometricService.isBiometricAvailable(),
              new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 800)),
            ]);
          } catch (err) {
            logger.debug("[AppLaunch] Biometric check fallback", { error: err });
            isBioEnabled = false;
          }

          if (isBioEnabled) {
            // Biometric enabled: navigate to auth screen in BIOMETRIC_REAUTH mode.
            // The auth screen will trigger the biometric prompt automatically after mounting.
            // We do NOT call biometricService.authenticate() here — the UI must be visible first.
            useAuthStore.setState({
              isLoggedIn: false,
              mobileNumber: user.mobileNumber,
              authFlowState: "BIOMETRIC_REAUTH",
            });
            if (!hasNavigated.current) {
              hasNavigated.current = true;
              router.replace("/(auth)/login");
            }
            return;
          }

          // Step 2: Biometric is disabled. Is App Passcode enabled?
          const hasPass = (await passcodeService.hasPasscode(user.mobileNumber)) || Boolean(user.hasPasscode);
          if (hasPass) {
            // Prompt App Passcode — numpad will appear in the auth screen
            useAuthStore.setState({
              isLoggedIn: false,
              mobileNumber: user.mobileNumber,
              authFlowState: "PASSCODE_LOGIN",
            });
            if (!hasNavigated.current) {
              hasNavigated.current = true;
              router.replace("/(auth)/login");
            }
            return;
          }

          // NO passcode, NO biometric -> Restore session -> Go to Home
          authStorage.saveSession({
            isLoggedIn: true,
            activeMobile: user.mobileNumber,
            lastLoginAt: new Date().toISOString(),
          });
          useAuthStore.getState().syncFromDevAuth();
          if (!hasNavigated.current) {
            hasNavigated.current = true;
            router.replace("/(main)/home");
          }
          return;
        }
      } catch (e) {
        logger.warn("[AppLaunch] App launch initialization error:", { error: e });
      } finally {
        if (isMounted && !hasNavigated.current) {
          setIsInitializing(false);
        }
      }
    }

    handleAppLaunch();

    // Absolute failsafe: if after 2.0s the app is still initializing, dismiss loading screen
    const failsafe = setTimeout(() => {
      if (isMounted && !hasNavigated.current) {
        setIsInitializing(false);
      }
    }, 2000);

    return () => {
      isMounted = false;
      clearTimeout(failsafe);
    };
  }, [router]);

  if (isInitializing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF5722" />
      </View>
    );
  }

  return <LandingScreen />;
}
