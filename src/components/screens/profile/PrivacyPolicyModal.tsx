import React from "react";
import { LegalPolicyModal, type LegalPolicyModalProps } from "./LegalPolicyModal";

export type PrivacyPolicyModalProps = Omit<LegalPolicyModalProps, "initialTab">;

export function PrivacyPolicyModal(props: PrivacyPolicyModalProps) {
  return <LegalPolicyModal {...props} initialTab="privacy" />;
}

export default PrivacyPolicyModal;
