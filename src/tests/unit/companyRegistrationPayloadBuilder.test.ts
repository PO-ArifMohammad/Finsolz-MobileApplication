import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCompanyRegistrationPayload,
  DOCUMENT_ID_MAP,
} from '../../modules/company-registration/services/companyRegistrationApi';
import { getInitialDraft } from '../../modules/company-registration/store/initialDraft';
import type { CompanyRegistrationDraft } from '../../modules/company-registration/types/registration.types';

test('1. buildCompanyRegistrationPayload converts director DOB to ISO YYYY-MM-DD', () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: 'Private Limited',
      authorizedCapital: 100000,
      paidUpCapital: 100000,
      numberOfShares: 10000,
      faceValuePerShare: 10,
    },
    directors: [
      {
        id: 'dir-1',
        name: 'Vikram Malhotra',
        pan: 'ABCDE1234F',
        dob: '15-08-1990',
        email: 'vikram@example.com',
        phone: '9876543210',
        numberOfShares: 5000,
      },
      {
        id: 'dir-2',
        name: 'Pooja Malhotra',
        pan: 'BCDEF2345G',
        dob: '25-12-1992',
        email: 'pooja@example.com',
        phone: '9876543211',
        numberOfShares: 5000,
      },
    ],
  };

  const payload = buildCompanyRegistrationPayload(draft);
  assert.equal(payload.directors[0].dob, '1990-08-15', 'Director 1 DOB must be formatted to ISO yyyy-MM-dd');
  assert.equal(payload.directors[1].dob, '1992-12-25', 'Director 2 DOB must be formatted to ISO yyyy-MM-dd');
});

test('2. buildCompanyRegistrationPayload strips dob and unknown fields from opcNominee', () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: 'One Person Company (OPC)',
      authorizedCapital: 100000,
      paidUpCapital: 100000,
      numberOfShares: 10000,
      faceValuePerShare: 10,
    },
    directors: [
      {
        id: 'dir-1',
        name: 'Single Founder',
        pan: 'ABCDE1234F',
        dob: '15-08-1990',
        email: 'founder@example.com',
        phone: '9876543210',
        numberOfShares: 10000,
      },
    ],
    opcNominee: {
      name: 'Nominee Person',
      pan: 'BCDEF2345G',
      aadhaar: '123456789012',
      email: 'nominee@example.com',
      phone: '9876543210',
      relationship: 'Brother',
      dob: '20-10-1995', // Extra UI property that must be omitted
    },
  };

  const payload = buildCompanyRegistrationPayload(draft);
  assert.ok(payload.opcNominee, 'opcNominee must be present for OPC');
  assert.equal((payload.opcNominee as Record<string, unknown>).dob, undefined, 'dob must NOT be sent in opcNominee');
  assert.deepEqual(Object.keys(payload.opcNominee).sort(), ['aadhaar', 'email', 'name', 'pan', 'phone', 'relationship'].sort());
});

test('3. buildCompanyRegistrationPayload omits opcNominee for non-OPC company types', () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: 'Private Limited',
      authorizedCapital: 100000,
    },
    opcNominee: {
      name: 'Should Be Omitted',
      pan: 'ABCDE1234F',
      aadhaar: '123456789012',
      email: 'omit@example.com',
      phone: '9876543210',
      relationship: 'Spouse',
    },
  };

  const payload = buildCompanyRegistrationPayload(draft);
  assert.equal(payload.opcNominee, undefined, 'opcNominee must be undefined for Private Limited');
});

test('4. buildCompanyRegistrationPayload omits accountNumber from company record', () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: 'Private Limited',
      authorizedCapital: 100000,
      accountNumber: '1234567890', // Client-only property
    },
  };

  const payload = buildCompanyRegistrationPayload(draft);
  assert.equal((payload.company as Record<string, unknown>).accountNumber, undefined, 'accountNumber must NOT be sent in company');
});

test('5. buildCompanyRegistrationPayload maps documents to 5 backend enum IDs and filters unknown', () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    documents: [
      { id: 'doc-pan', name: 'PAN', category: 'KYC', required: true, status: 'Uploaded', fileName: 'pan.pdf', fileUri: 'file:///pan.pdf' },
      { id: 'doc-aadhaar', name: 'Aadhaar', category: 'KYC', required: true, status: 'Uploaded', fileName: 'aadhaar.pdf', fileUri: 'file:///aadhaar.pdf' },
      { id: 'doc-address', name: 'Proof', category: 'Office', required: true, status: 'Uploaded', fileName: 'office.pdf', fileUri: 'file:///office.pdf' },
      { id: 'doc-utility', name: 'Utility', category: 'Office', required: true, status: 'Uploaded', fileName: 'bill.pdf', fileUri: 'file:///bill.pdf' },
      { id: 'doc-noc', name: 'NOC', category: 'Office', required: false, status: 'Pending' },
      { id: 'doc-moa', name: 'MOA', category: 'Statutory', required: false, status: 'Pending' },
    ],
  };

  const payload = buildCompanyRegistrationPayload(draft);
  assert.equal(payload.documents.length, 5, 'Must keep only 5 mapped enum documents');
  const ids = payload.documents.map((d) => d.id);
  assert.deepEqual(ids, ['DIRECTOR_PAN', 'DIRECTOR_ID_PROOF', 'REGISTERED_OFFICE_PROOF', 'OFFICE_UTILITY_BILL', 'PROPERTY_OWNER_NOC']);
});

test('6. buildCompanyRegistrationPayload guarantees positive capital fields', () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: 'Private Limited',
      authorizedCapital: 0,
      paidUpCapital: 0,
      numberOfShares: 0,
      faceValuePerShare: 0,
    },
  };

  const payload = buildCompanyRegistrationPayload(draft);
  assert.ok(payload.company.authorizedCapital > 0, 'authorizedCapital must be positive');
  assert.ok(payload.company.paidUpCapital > 0, 'paidUpCapital must be positive');
  assert.ok(payload.company.numberOfShares > 0, 'numberOfShares must be positive');
  assert.ok(payload.company.faceValuePerShare > 0, 'faceValuePerShare must be positive');
});
