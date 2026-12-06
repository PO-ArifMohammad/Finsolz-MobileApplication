import React from "react";
import { LegalPolicyModal, type LegalPolicyModalProps } from "./LegalPolicyModal";

export type TermsConditionsModalProps = Omit<LegalPolicyModalProps, "initialTab">;

export function TermsConditionsModal(props: TermsConditionsModalProps) {
  return <LegalPolicyModal {...props} initialTab="terms" />;
}

export default TermsConditionsModal;
