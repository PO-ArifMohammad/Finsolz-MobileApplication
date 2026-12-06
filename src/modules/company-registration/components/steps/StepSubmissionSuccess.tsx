import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, BackHandler } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import { formatSubmissionDate } from '@/shared/formatters/dateFormatter';
import { styles } from './StepSubmissionSuccess.styles';

export const StepSubmissionSuccess: React.FC = () => {
  const router = useRouter();
  const draft = useCompanyRegistrationStore((state) => state.draft);

  const appId = draft.id || 'Not available';
  const companyName = draft.company?.proposedName1 || 'Your Company';
  const statusText = draft.status || 'Under Verification';
  const rawDate = draft.createdAt || new Date().toISOString().split('T')[0];
  const appliedDate = formatSubmissionDate(rawDate) || rawDate;
  const estCompletion = (draft as unknown as { estCompletion?: string }).estCompletion;

  const isNavigatingRef = useRef(false);

  const handleGoHome = () => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    router.replace('/(main)/home');
  };

  const handleTrackApplication = () => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    const targetId = draft.id;
    if (targetId && targetId !== 'Not available') {
      router.push(`/application/${targetId}` as any);
    } else {
      router.replace('/(main)/applications');
    }
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleContactSupport = () => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    router.push('/chat/support');
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleGoHome();
      return true;
    });
    return () => {
      sub.remove();
      isNavigatingRef.current = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      {/* Section 1 – Green Success Banner */}
      <View style={styles.successBanner}>
        <View style={styles.successIconCircle}>
          <Ionicons name="checkmark" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.successTextContainer}>
          <Text style={styles.successTitle}>Application Submitted!</Text>
          <Text style={styles.successSubtitle}>
            Your company incorporation application has been successfully submitted with Finsolz.
          </Text>
        </View>
      </View>

      {/* Section 2 – Dark Blue Application Details Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroAppIdLabel}>APPLICATION ID</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>{statusText}</Text>
          </View>
        </View>

        <Text
          style={styles.heroAppIdValue}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {appId}
        </Text>

        <View style={styles.heroDivider} />

        <View style={styles.heroRow}>
          <Text style={styles.rowLabel}>Company</Text>
          <Text style={styles.rowValue} numberOfLines={1}>
            {companyName}
          </Text>
        </View>

        <View style={styles.heroDivider} />

        <View style={styles.heroRow}>
          <Text style={styles.rowLabel}>Service</Text>
          <Text style={styles.rowValue} numberOfLines={1}>
            Company Incorporation
          </Text>
        </View>

        <View style={styles.heroDivider} />

        <View style={styles.heroRow}>
          <Text style={styles.rowLabel}>Applied On</Text>
          <Text style={styles.rowValue}>{appliedDate}</Text>
        </View>

        {estCompletion ? (
          <>
            <View style={styles.heroDivider} />
            <View style={styles.heroRow}>
              <Text style={styles.rowLabel}>Est. Completion</Text>
              <Text style={styles.rowValue}>{estCompletion}</Text>
            </View>
          </>
        ) : null}
      </View>

      {/* Section 3 – Action Buttons */}
      <View style={styles.actionButtonsCol}>
        <TouchableOpacity
          style={styles.primaryHomeBtn}
          activeOpacity={0.85}
          onPress={handleGoHome}
        >
          <Ionicons name="home" size={19} color="#FFFFFF" />
          <Text style={styles.primaryHomeBtnText}>Go to Home Dashboard</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryAppBtn}
          activeOpacity={0.8}
          onPress={handleTrackApplication}
        >
          <Ionicons name="folder-outline" size={19} color="#083B75" />
          <Text style={styles.secondaryAppBtnText}>Track My Application</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.contactSupportBtn}
          activeOpacity={0.8}
          onPress={handleContactSupport}
        >
          <Ionicons name="chatbubble-outline" size={18} color="#64748B" />
          <Text style={styles.contactSupportBtnText}>Contact Support / CA</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default StepSubmissionSuccess;
