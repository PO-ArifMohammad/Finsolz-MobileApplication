import type { Ionicons } from '@expo/vector-icons';

export interface KycChecklistItem {
  id: string;
  name: string;
  subtitle: string;
  section: string;
  required: boolean;
  iconName?: keyof typeof Ionicons.glyphMap;
  iconBg?: string;
  iconColor?: string;
}

export const CHECKLIST_ITEMS: KycChecklistItem[] = [
  // PROMOTER / DIRECTOR KYC
  {
    id: 'doc-pan',
    name: 'PAN Card',
    subtitle: 'Front copy with clear name & photo',
    section: 'PROMOTER / DIRECTOR KYC',
    required: true,
    iconName: 'card',
    iconBg: '#E0F2FE',
    iconColor: '#0284C7',
  },
  {
    id: 'doc-aadhaar',
    name: 'Identity / Address Proof',
    subtitle: 'Aadhaar / Passport / Voter ID with clear address',
    section: 'PROMOTER / DIRECTOR KYC',
    required: true,
    iconName: 'finger-print',
    iconBg: '#F3E8FF',
    iconColor: '#7E22CE',
  },
  {
    id: 'doc-photo',
    name: 'Passport Photo',
    subtitle: 'Recent colour photo with white background',
    section: 'PROMOTER / DIRECTOR KYC',
    required: false,
    iconName: 'image',
    iconBg: '#FEF0E6',
    iconColor: '#EA580C',
  },

  // REGISTERED OFFICE PROOFS
  {
    id: 'doc-address',
    name: 'Office Address Proof',
    subtitle: 'Electricity Bill / Rental Agreement / Ownership Proof',
    section: 'REGISTERED OFFICE PROOFS',
    required: true,
    iconName: 'home',
    iconBg: '#FEF3C7',
    iconColor: '#D97706',
  },
  {
    id: 'doc-utility',
    name: 'Office Utility Bill',
    subtitle: 'Electricity / Water / Telephone bill (<= 60 days old)',
    section: 'REGISTERED OFFICE PROOFS',
    required: true,
    iconName: 'receipt',
    iconBg: '#DCFCE7',
    iconColor: '#16A34A',
  },
  {
    id: 'doc-noc',
    name: 'Owner NOC',
    subtitle: 'Required for Rented or Leased premises',
    section: 'REGISTERED OFFICE PROOFS',
    required: true,
    iconName: 'document-attach',
    iconBg: '#FCE7F3',
    iconColor: '#DB2777',
  },

  // STATUTORY DOCUMENTS
  {
    id: 'doc-moa',
    name: 'Memorandum of Association (MOA)',
    subtitle: 'e-MoA charter documentation for incorporation filing',
    section: 'STATUTORY DOCUMENTS',
    required: false,
    iconName: 'document-text',
    iconBg: '#E0E7FF',
    iconColor: '#4F46E5',
  },
  {
    id: 'doc-aoa',
    name: 'Articles of Association (AOA)',
    subtitle: 'e-AoA charter documentation for incorporation filing',
    section: 'STATUTORY DOCUMENTS',
    required: false,
    iconName: 'book',
    iconBg: '#F1F5F9',
    iconColor: '#475569',
  },
];

export const SECTIONS: readonly string[] = [
  'PROMOTER / DIRECTOR KYC',
  'REGISTERED OFFICE PROOFS',
  'STATUTORY DOCUMENTS',
];
