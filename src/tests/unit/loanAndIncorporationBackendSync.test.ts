import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

(globalThis as any).__DEV__ = true;
(globalThis as any).ErrorUtils = { setGlobalHandler: () => {}, getGlobalHandler: () => () => {} };

const require = createRequire(import.meta.url);
const Module = require('module');
const originalRequire = Module.prototype.require;
const mockAsyncStore = new Map<string, string>();

Module.prototype.require = function (id: string, ...args: any[]) {
  if (/\.(png|jpg|jpeg|gif|webp|svg)$/i.test(id)) return 1;
  if (id === 'expo-router') {
    const api = { useRouter: () => ({ replace: () => {}, push: () => {}, back: () => {} }), useLocalSearchParams: () => ({}) };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo-secure-store') {
    const s = new Map<string, string>();
    const api = { getItemAsync: async (k: string) => s.get(k) || null, setItemAsync: async (k: string, v: string) => { s.set(k, v); }, deleteItemAsync: async (k: string) => { s.delete(k); } };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo-notifications') {
    const api = {
      getPermissionsAsync: async () => ({ status: 'granted' }),
      requestPermissionsAsync: async () => ({ status: 'granted' }),
      setNotificationHandler: () => {},
      addNotificationReceivedListener: () => ({ remove: () => {} }),
      addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
    };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'react-native') {
    return {
      Platform: { OS: 'android', select: (obj: any) => obj.android || obj.default },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
      Alert: { alert: () => {} },
      StyleSheet: { create: (s: any) => s },
      NativeModules: {},
      AppRegistry: { registerComponent: () => {} },
      LogBox: { ignoreLogs: () => {} },
    };
  }
  if (id === 'expo-modules-core') {
    const api = { EventEmitter: class { addListener() { return { remove: () => {} }; } }, requireNativeModule: () => ({}), requireOptionalNativeModule: () => null, Platform: { OS: 'android' } };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo-constants') {
    return {
      default: { expoConfig: { hostUri: '127.0.0.1:8086' }, executionEnvironment: 'bare' },
      expoConfig: { hostUri: '127.0.0.1:8086' },
      ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
      __esModule: true,
    };
  }
  if (id === 'expo-file-system' || id.startsWith('expo-file-system/')) {
    const api = {
      documentDirectory: 'file:///tmp/',
      cacheDirectory: 'file:///tmp/',
      getInfoAsync: async () => ({ exists: true, size: 1024 }),
      readAsStringAsync: async () => '',
    };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo' || id.startsWith('expo/') || id === 'expo-device' || id === 'expo-linking') {
    const api = { isDevice: true, createURL: (p: string) => p };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo-local-authentication') {
    const api = {
      hasHardwareAsync: async () => false,
      isEnrolledAsync: async () => false,
      supportedAuthenticationTypesAsync: async () => [],
      authenticateAsync: async () => ({ success: false }),
    };
    return { ...api, default: api, __esModule: true };
  }
  if (id === '@react-native-async-storage/async-storage') {
    const api = {
      getItem: async (k: string) => mockAsyncStore.get(k) ?? null,
      setItem: async (k: string, v: string) => { mockAsyncStore.set(k, String(v)); },
      removeItem: async (k: string) => { mockAsyncStore.delete(k); },
      clear: async () => { mockAsyncStore.clear(); },
      getAllKeys: async () => Array.from(mockAsyncStore.keys()),
    };
    return { ...api, default: api, __esModule: true };
  }
  return originalRequire.apply(this, [id, ...args]);
};

let apiClient: typeof import('../../core/api/apiClient').apiClient;
let tokenRefreshManager: typeof import('../../core/authentication/tokenRefreshManager').tokenRefreshManager;
let companyRegistrationV1Api: typeof import('../../modules/company-registration/services/companyRegistrationV1Api').companyRegistrationV1Api;
let crMapper: typeof import('../../modules/applications/services/companyRegistrationAppMapper');
let loanMapper: typeof import('../../modules/applications/services/loanApplicationMapper');
let loanDocMapper: typeof import('../../modules/applications/services/loanDocumentMapper');
let fetchDocumentDataUri: typeof import('../../modules/applications/services/applicationDocUriHelper').fetchDocumentDataUri;
let statusUtils: typeof import('../../modules/applications/utils/applicationStatusUtils');
let draftMappers: typeof import('../../store/applicationDraftMappers');
let detailsUtils: typeof import('../../components/screens/application/applicationDetailsUtils');

test('setup modules', async () => {
  ({ apiClient } = await import('../../core/api/apiClient'));
  ({ tokenRefreshManager } = await import('../../core/authentication/tokenRefreshManager'));
  ({ companyRegistrationV1Api } = await import('../../modules/company-registration/services/companyRegistrationV1Api'));
  crMapper = await import('../../modules/applications/services/companyRegistrationAppMapper');
  loanMapper = await import('../../modules/applications/services/loanApplicationMapper');
  loanDocMapper = await import('../../modules/applications/services/loanDocumentMapper');
  ({ fetchDocumentDataUri } = await import('../../modules/applications/services/applicationDocUriHelper'));
  statusUtils = await import('../../modules/applications/utils/applicationStatusUtils');
  draftMappers = await import('../../store/applicationDraftMappers');
  detailsUtils = await import('../../components/screens/application/applicationDetailsUtils');
});

test('1. Company Incorporation excludes DRAFT and pre-submit IN_PROGRESS while keeping SUBMITTED and post-submit IN_PROGRESS', async () => {
  const origList = companyRegistrationV1Api.listRegistrations;
  const origReview = companyRegistrationV1Api.getRegistration;

  companyRegistrationV1Api.listRegistrations = async () => [
    { id: 1, applicationNumber: 'CR2026000001', companyType: 'Private Limited', constitutionType: 'Private Limited Company', status: 'DRAFT', currentStep: 0 },
    { id: 2, applicationNumber: 'CR2026000002', companyType: 'Private Limited', constitutionType: 'Private Limited Company', status: 'IN_PROGRESS', currentStep: 3 },
    { id: 3, applicationNumber: 'CR2026000003', companyType: 'Private Limited', constitutionType: 'Private Limited Company', status: 'IN_PROGRESS', currentStep: 9 },
    { id: 4, applicationNumber: 'CR2026000004', companyType: 'LLP', constitutionType: 'Limited Liability Partnership', status: 'SUBMITTED', createdAt: '2026-11-26T10:00:00' },
  ];
  companyRegistrationV1Api.getRegistration = async (id) => ({
    application: {
      id: Number(id),
      applicationNumber: `CR202600000${id}`,
      companyType: 'Private Limited',
      constitutionType: 'Private Limited Company',
      status: id === 4 ? 'SUBMITTED' : 'IN_PROGRESS',
      currentStep: id === 2 ? 3 : 9,
    },
    companyDetails: {
      primaryActivity: 'Software',
      nicCode: '62011',
      proposedName1: `Acme Tech ${id}`,
      proposedName2: `Beta Tech ${id}`,
      nameSuffix: 'Private Limited',
    },
    tracking: id === 2 ? [] : [{ id: 10, stage: 'APPLICATION_SUBMITTED', status: 'COMPLETED', completedAt: '2026-11-27T15:05:24.41985' }],
    payments: [],
    documents: [],
  });

  try {
    const apps = await crMapper.fetchCompanyRegistrationApplications();
    assert.deepEqual(
      apps.map((a) => a.id),
      ['CR2026000003', 'CR2026000004'],
    );
    const cr4 = apps.find((a) => a.id === 'CR2026000004')!;
    assert.equal(cr4.formData?.companyName, 'Acme Tech 4 Private Limited');
    assert.deepEqual(detailsUtils.resolveOverviewHighlightRow(cr4), {
      label: 'Company Name',
      value: 'Acme Tech 4 Private Limited',
      icon: 'business-outline',
    });
    const resolvedDate = detailsUtils.resolveApplicationAppliedDate(cr4, cr4.formData);
    assert.ok(resolvedDate.startsWith('27 Nov 2026'), `Unexpected formatted date: ${resolvedDate}`);
    assert.equal(resolvedDate.includes('2026-11-27T'), false);
  } finally {
    companyRegistrationV1Api.listRegistrations = origList;
    companyRegistrationV1Api.getRegistration = origReview;
  }
});

test('2. Loans backend fetch maps all 8 loan services, excludes DRAFT rows, and sets backend overview highlights', async () => {
  const origGet = apiClient.get;
  apiClient.get = (async (url: string) => {
    if (url.includes('/loan/personal/')) {
      return [
        { id: 'PL-DRAFT', status: 'DRAFT', loanAmount: 50000 },
        { id: 'PL-101', status: 'SUBMITTED', employerName: 'Infosys Limited', loanAmount: 200000, createdAt: '2026-11-20T09:00:00' },
      ];
    }
    if (url.includes('/homeloan/requirements')) {
      return [
        { homeLoanId: 'HL-102', applicationStatus: 'SUBMITTED', loanPurpose: 'PURCHASE_NEW_HOME', propertyStatus: 'PROPERTY_IDENTIFIED', requestedLoanAmount: 3500000 },
      ];
    }
    if (url.includes('/property/application/my-applications')) {
      return [
        { id: 'PROP-DRAFT', status: 'DRAFT' },
        { id: 'PROP-103', status: 'UNDER_REVIEW', propertyType: 'RESIDENTIAL_FLAT', city: 'Hyderabad', requestedLoanAmount: 1500000, createdAt: '2026-11-21T10:00:00' },
      ];
    }
    if (url.includes('/vehicle-loan/application/my-applications')) {
      return [
        { vehicleLoanId: 'VL-104', applicationStatus: 'APPROVED', vehicleMake: 'Hyundai', vehicleModel: 'Creta', requestedLoanAmount: 800000, createdAt: '2026-11-22T11:00:00' },
      ];
    }
    if (url.includes('/machinery/application/my-applications')) {
      return [
        { id: 'ML-105', status: 'SUBMITTED', machineryName: 'CNC Milling Machine', loanAmount: 600000, createdAt: '2026-11-23T12:00:00' },
      ];
    }
    if (url.includes('/msme/application/my-applications')) {
      return [
        { id: 'MSME-106', status: 'COMPLETED', businessName: 'Deccan Precision Works', requestedLoanAmount: 900000, createdAt: '2026-11-24T13:00:00' },
      ];
    }
    if (url.includes('/business/application/my-applications')) {
      return [
        {
          id: 'LOAN-BIZ-2026-0001',
          status: 'SUBMITTED',
          loanPurpose: 'WORKING_CAPITAL_INVENTORY',
          loanAmount: 450000,
          createdAt: '2026-11-25T14:00:00',
          businessProfile: { firmName: 'Sai Agro Traders' },
        },
      ];
    }
    if (url.includes('/project-finance/application/my-applications')) {
      return [
        { id: 'LOAN-PF-2026-0001', status: 'SUBMITTED', projectName: 'Solar Cold Storage Park', requiredFundingAmount: 5000000, createdAt: '2026-11-26T15:00:00' },
      ];
    }
    return [];
  }) as any;

  try {
    const apps = await loanMapper.fetchLoanApplications();
    assert.equal(apps.length, 8);
    assert.ok(!apps.some((a) => a.id.includes('DRAFT')));
    assert.deepEqual(
      apps.map((a) => a.serviceId),
      ['personal-loan', 'home-loan', 'property-loan', 'vehicle-loan', 'machinery-loan', 'msme-loan', 'business-loan', 'project-finance'],
    );
    apps.forEach((app) => {
      assert.equal(app.category, 'LOANS');
      assert.equal(statusUtils.matchesCategoryFilter(app, 'LOANS'), true);
      assert.equal(statusUtils.isLoanServiceId(app.serviceId, app.category), true);
    });
    assert.equal(apps.find((a) => a.serviceId === 'business-loan')?.serviceName, 'Working Capital Loan');

    const byId = Object.fromEntries(apps.map((a) => [a.serviceId, detailsUtils.resolveOverviewHighlightRow(a)]));
    assert.deepEqual(byId['business-loan']?.value, 'Sai Agro Traders');
    assert.equal(byId['business-loan']?.label, 'Business Trade Name');
    assert.deepEqual(byId['personal-loan']?.value, 'Infosys Limited');
    assert.deepEqual(byId['home-loan']?.value, 'Purchase New Home (Property Identified)');
    assert.deepEqual(byId['property-loan']?.value, 'Residential Flat, Hyderabad');
    assert.deepEqual(byId['vehicle-loan']?.value, 'Hyundai Creta');
    assert.deepEqual(byId['machinery-loan']?.value, 'CNC Milling Machine');
    assert.deepEqual(byId['msme-loan']?.value, 'Deccan Precision Works');
    assert.deepEqual(byId['project-finance']?.value, 'Solar Cold Storage Park');
    assert.equal(detailsUtils.resolveApplicationAppliedDate(apps[1], apps[1].formData), 'Submitted');
  } finally {
    apiClient.get = origGet;
  }
});

test('3. Loan document list & preview URI helpers resolve inline base64 and binary downloads', async () => {
  const origGet = apiClient.get;
  const origToken = tokenRefreshManager.getValidAccessToken;
  const origFetch = globalThis.fetch;

  tokenRefreshManager.getValidAccessToken = async () => 'jwt-loan-token';
  apiClient.get = (async (url: string) => {
    if (url === '/loan/personal/documents/PL-101') {
      return { panCardFileSize: 1024, panCardFileContentType: 'application/pdf', createdAt: '2026-11-20T10:00:00' };
    }
    if (url === '/loan/business/documents/LOAN-BIZ-2026-0001') {
      return { profitLossStatementFile: 'JVBERi0xLjQK' };
    }
    return null;
  }) as any;

  let binaryUrl = '';
  globalThis.fetch = (async (url: string) => {
    binaryUrl = url;
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/pdf' },
      arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4').buffer,
    } as any;
  }) as any;

  try {
    const personalDocs = await loanDocMapper.fetchLoanDocumentsForApp('PL-101', 'personal-loan');
    assert.equal(personalDocs.length, 1);
    assert.equal(personalDocs[0].documentKey, 'pancardfile');

    const personalUri = await fetchDocumentDataUri('personal-loan', { id: 'PL-101' }, 'PAN Card', 'pancardfile');
    assert.ok(binaryUrl.endsWith('/loan/personal/documents/PL-101/download/pancardfile'));
    assert.ok(personalUri?.startsWith('data:application/pdf;base64,'));

    const bizUri = await fetchDocumentDataUri('business-loan', { id: 'LOAN-BIZ-2026-0001' }, 'Profit & Loss Statement', 'financial_statements');
    assert.equal(bizUri, 'data:application/pdf;base64,JVBERi0xLjQK');
  } finally {
    apiClient.get = origGet;
    tokenRefreshManager.getValidAccessToken = origToken;
    globalThis.fetch = origFetch;
  }
});

test('4. Draft resume routes and category fallback preserve Incorporation & Loan drafts cleanly', () => {
  assert.equal(draftMappers.getDraftResumeRoute('company-registration', 2), '/service/company-registration?resume=true');
  assert.equal(draftMappers.getDraftResumeRoute('loan-personal-loan', 1), '/service/loans?resume=personal-loan');
  assert.equal(draftMappers.getDraftResumeRoute('project-finance', 0), '/service/loans?resume=project-finance');

  const crDraft = draftMappers.draftToApplication({ serviceKey: 'company-registration', step: 2 }, '9876543210');
  assert.equal(crDraft.category, 'BUSINESS');
  assert.equal(crDraft.formData?.resumeRoute, '/service/company-registration?resume=true');

  const loanDraft = draftMappers.draftToApplication({ serviceKey: 'loan-home-loan', step: 1 }, '9876543210');
  assert.equal(loanDraft.category, 'LOANS');
  assert.equal(loanDraft.formData?.resumeRoute, '/service/loans?resume=home-loan');
});

test('5. All new and modified files satisfy < 400 line limit and zero for/while loops', () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const files = [
    '../../modules/applications/services/loanApplicationMapper.ts',
    '../../modules/applications/services/loanDocumentMapper.ts',
    '../../modules/applications/services/loanDocUriHelper.ts',
    '../../modules/applications/services/applicationService.ts',
    '../../modules/applications/services/applicationDocUriHelper.ts',
    '../../modules/applications/services/companyRegistrationAppMapper.ts',
    '../../store/applicationStore.ts',
    '../../store/applicationDraftMappers.ts',
    '../../app/application/[id].tsx',
    '../../styles/app/application/[id].styles.ts',
    '../../components/screens/application/OverviewTab.tsx',
    '../../components/screens/application/applicationDetailsUtils.ts',
    '../../components/screens/application/DocumentsTab.tsx',
    '../../components/screens/applications/ApplicationCardItem.tsx',
  ];
  const loopRegex = /\b(for|while)\s*\(/;
  files.forEach((rel) => {
    const content = fs.readFileSync(path.resolve(testDir, rel), 'utf8');
    const lines = content.split(/\r?\n/).length;
    assert.ok(lines < 400, `${path.basename(rel)} must be < 400 lines (got ${lines})`);
    assert.equal(loopRegex.test(content), false, `${path.basename(rel)} must not contain for/while loops`);
  });
});
