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

Module.prototype.require = function (id: string, ...args: any[]) {
  if (/\.(png|jpg|jpeg|gif|webp|svg)$/i.test(id)) {
    return 1;
  }
  if (id === 'expo-router') {
    const api = {
      useRouter: () => ({ replace: () => {}, push: () => {}, back: () => {}, dismissTo: () => {} }),
      useLocalSearchParams: () => ({}),
    };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo-secure-store') {
    const store = new Map<string, string>();
    const api = {
      getItemAsync: async (k: string) => store.get(k) || null,
      setItemAsync: async (k: string, v: string) => { store.set(k, v); },
      deleteItemAsync: async (k: string) => { store.delete(k); },
    };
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
      NativeModules: { EXDevLauncher: undefined, EXUpdates: undefined },
      AppRegistry: { registerComponent: () => {} },
      LogBox: { ignoreLogs: () => {} },
    };
  }
  if (id === 'expo-modules-core') {
    const api = {
      EventEmitter: class {
        addListener() { return { remove: () => {} }; }
        removeListener() {}
      },
      NativeModulesProxy: {},
      requireNativeModule: () => ({}),
      requireOptionalNativeModule: () => null,
      Platform: { OS: 'android' },
    };
    return { ...api, default: api, __esModule: true };
  }
  if (id === 'expo-constants') {
    return {
      default: { expoConfig: { hostUri: '192.168.88.22:8086' }, executionEnvironment: 'bare' },
      expoConfig: { hostUri: '192.168.88.22:8086' },
      ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
      __esModule: true,
    };
  }
  if (id === '@react-native-async-storage/async-storage') {
    const store = new Map<string, string>();
    const api = {
      getItem: async (k: string) => store.get(k) || null,
      setItem: async (k: string, v: string) => store.set(k, String(v)),
      removeItem: async (k: string) => store.delete(k),
      clear: async () => store.clear(),
      getAllKeys: async () => Array.from(store.keys()),
    };
    return { ...api, default: api, __esModule: true };
  }
  return originalRequire.apply(this, [id, ...args]);
};

let useCompanyRegistrationStore: typeof import('../../modules/company-registration/store/companyRegistrationSlice').useCompanyRegistrationStore;
let persistCompanyRegistrationStep: typeof import('../../modules/company-registration/hooks/useCompanyRegistrationWorkflow').persistCompanyRegistrationStep;
let submitCompanyRegistrationV1: typeof import('../../modules/company-registration/hooks/useCompanyRegistrationWorkflow').submitCompanyRegistrationV1;
let companyRegistrationV1Api: typeof import('../../modules/company-registration/services/companyRegistrationV1Api').companyRegistrationV1Api;
let mappers: typeof import('../../modules/company-registration/services/companyRegistrationV1Mappers');
let appMapper: typeof import('../../modules/applications/services/companyRegistrationAppMapper');
let fetchDocumentDataUri: typeof import('../../modules/applications/services/applicationDocUriHelper').fetchDocumentDataUri;
let apiClient: typeof import('../../core/api/apiClient').apiClient;
let tokenRefreshManager: typeof import('../../core/authentication/tokenRefreshManager').tokenRefreshManager;

test.before(async () => {
  ({ useCompanyRegistrationStore } = await import('../../modules/company-registration/store/companyRegistrationSlice'));
  ({ persistCompanyRegistrationStep, submitCompanyRegistrationV1 } = await import(
    '../../modules/company-registration/hooks/useCompanyRegistrationWorkflow'
  ));
  ({ companyRegistrationV1Api } = await import('../../modules/company-registration/services/companyRegistrationV1Api'));
  mappers = await import('../../modules/company-registration/services/companyRegistrationV1Mappers');
  appMapper = await import('../../modules/applications/services/companyRegistrationAppMapper');
  ({ fetchDocumentDataUri } = await import('../../modules/applications/services/applicationDocUriHelper'));
  ({ apiClient } = await import('../../core/api/apiClient'));
  ({ tokenRefreshManager } = await import('../../core/authentication/tokenRefreshManager'));
});

test('1. Step 0-4 and 6 workflows hit V1 POST/PUT/submit and preserve Review Edit fields', async () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  const calls: { method: string; path: string; body: any }[] = [];
  const origPost = apiClient.post;
  const origPut = apiClient.put;

  const buildMockReview = (id: number, step: number, status = 'DRAFT') => ({
    application: {
      id,
      applicationNumber: `CR2026${String(id).padStart(6, '0')}`,
      companyType: useCompanyRegistrationStore.getState().draft.company.companyType,
      constitutionType: 'One Person Company',
      status,
      currentStep: step,
    },
    persons: [
      { id: 701, personType: 'DIRECTOR', name: 'Aarav Rao', pan: 'ABCDE1234F', email: 'aarav@acme.in' },
      { id: 702, personType: 'NOMINEE', name: 'Meera Rao', pan: 'PQRST5678L', email: 'meera@acme.in' },
    ],
    shareholdings: [{ id: 801, person: 'Aarav Rao', numberOfShares: 10000, shareValue: 100000, percentage: 100 }],
    documents: [],
  });

  apiClient.post = (async <T>(p: string, b?: unknown): Promise<T> => {
    calls.push({ method: 'POST', path: p, body: b });
    if (p.endsWith('/submit')) {
      return {
        applicationId: 55,
        applicationNumber: 'CR2026000055',
        status: 'SUBMITTED',
        submittedAt: '2026-11-26T10:12:00',
      } as unknown as T;
    }
    return buildMockReview(55, 1, 'DRAFT') as unknown as T;
  }) as any;
  apiClient.put = (async <T>(p: string, b?: unknown): Promise<T> => {
    calls.push({ method: 'PUT', path: p, body: b });
    return buildMockReview(55, (b as any)?.currentStep || 2, 'DRAFT') as unknown as T;
  }) as any;

  try {
    // Step 0 -> POST create
    store.setCompanyType('One Person Company (OPC)');
    await persistCompanyRegistrationStep(0, 1);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].path, '/api/v1/company-registrations');
    assert.equal(calls[0].body.constitutionType, 'One Person Company');
    assert.equal(useCompanyRegistrationStore.getState().registrationId, '55');
    assert.equal(useCompanyRegistrationStore.getState().draft.id, 'CR2026000055');

    // Step 1 -> PUT section with Public vs Private companyClass check
    store.updateCompanyDetails({
      companyCategory: 'Company limited by Shares',
      companySubCategory: 'Indian Non-Government Company',
      primaryActivity: 'Software Consultancy',
      nicCode: '62011',
      proposedName1: 'Acme Tech OPC',
      proposedName2: 'Acme Systems OPC',
    });
    await persistCompanyRegistrationStep(1, 2);
    assert.equal(calls[1].method, 'PUT');
    assert.equal(calls[1].path, '/api/v1/company-registrations/55');
    assert.equal(calls[1].body.companyDetails.companyClass, 'Private');
    assert.equal((calls[1].body.companyDetails as any).companyEmail, undefined);

    // Step 2 -> PUT sends only registeredOffice (with companyEmail/companyMobile) and omits companyDetails & file:// URIs
    store.updateCompanyDetails({
      registeredAddressLine: '12 MG Road',
      registeredCity: 'Bengaluru',
      registeredState: 'Karnataka',
      registeredPincode: '560001',
      premisesOwnership: 'Rented',
      companyEmail: 'founder@acmetech.in',
      companyMobile: '9876543210',
      officeAddressProofUri: 'file:///local/tmp/office.pdf',
      ownershipDocUri: 'file:///local/tmp/rent.pdf',
    });
    await persistCompanyRegistrationStep(2, 3);
    assert.equal(calls[2].method, 'PUT');
    assert.equal(calls[2].body.companyDetails, undefined);
    assert.equal(calls[2].body.registeredOffice.companyEmail, 'founder@acmetech.in');
    assert.equal(calls[2].body.registeredOffice.companyMobile, '9876543210');
    assert.equal((calls[2].body.registeredOffice as any).officeAddressProofUri, undefined);

    // Step 1 Review Edit -> keeps companyDetails free of office contact fields
    await persistCompanyRegistrationStep(1, 6);
    assert.equal(calls[3].method, 'PUT');
    assert.equal(calls[3].body.currentStep, 6);
    assert.equal((calls[3].body.companyDetails as any).companyEmail, undefined);
    assert.equal((calls[3].body.companyDetails as any).companyMobile, undefined);

    // Step 3 -> updates OPC sole director + NOMINEE with ISO dob and syncs returned backendPersonId
    const opcDirectorId = useCompanyRegistrationStore.getState().draft.directors[0].id;
    store.updateDirector(opcDirectorId, {
      name: 'Aarav Rao',
      pan: 'ABCDE1234F',
      dob: '15-08-1992',
      email: 'aarav@acme.in',
      phone: '9876543210',
    });
    store.setOpcNominee({
      name: 'Meera Rao',
      pan: 'PQRST5678L',
      aadhaar: '123456789012',
      dob: '20-05-1994',
      email: 'meera@acme.in',
      phone: '9876543211',
      relationship: 'Spouse',
    });
    await persistCompanyRegistrationStep(3, 4);
    assert.equal(calls[4].body.persons.length, 2);
    assert.equal(calls[4].body.persons[0].personType, 'DIRECTOR');
    assert.equal(calls[4].body.persons[0].dob, '1992-08-15');
    assert.equal(calls[4].body.persons[1].personType, 'NOMINEE');
    assert.equal(calls[4].body.persons[1].dob, '1994-05-20');
    assert.equal(useCompanyRegistrationStore.getState().draft.directors[0].backendPersonId, 701);
    assert.equal(useCompanyRegistrationStore.getState().draft.opcNominee?.backendPersonId, 702);

    // Step 4 -> excludes NOMINEE from shareholdings without duplicating persons or dummy linkedRegistrations
    store.updateCompanyDetails({ authorizedCapital: 100000, faceValuePerShare: 10, numberOfShares: 10000 });
    await persistCompanyRegistrationStep(4, 5);
    assert.equal(calls[5].body.shareholdings.length, 1);
    assert.equal(calls[5].body.shareholdings[0].person, 'Aarav Rao');
    assert.equal((calls[5].body as any).persons, undefined);
    assert.equal((calls[5].body as any).linkedRegistrations, undefined);
    assert.equal(useCompanyRegistrationStore.getState().draft.directors[0].backendShareholdingId, 801);

    // Step 6 Submit -> persists final currentStep via PUT (no dummy linkedRegistrations) then calls POST .../submit
    const submitted = await submitCompanyRegistrationV1();
    assert.equal(calls[6].method, 'PUT');
    assert.equal((calls[6].body as any).linkedRegistrations, undefined);
    assert.equal(calls[7].method, 'POST');
    assert.equal(calls[7].path, '/api/v1/company-registrations/55/submit');
    assert.equal(submitted.applicationNumber, 'CR2026000055');
  } finally {
    apiClient.post = origPost;
    apiClient.put = origPut;
  }
});

test('2. Step 5 uploads all 8 GST-style docs (including passportPhoto, moa, aoa) in one multipart request and deletes cleared keys', async () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();
  store.setRegistrationId('77');

  const uploads: { url: string; auth: string; fields: string[] }[] = [];
  const deletes: string[] = [];
  const puts: { path: string; body: any }[] = [];

  const origGet = apiClient.get;
  const origPut = apiClient.put;
  const origDel = apiClient.delete;
  const origToken = tokenRefreshManager.getValidAccessToken;
  const origXhr = (globalThis as any).XMLHttpRequest;
  const origFormData = (globalThis as any).FormData;

  tokenRefreshManager.getValidAccessToken = async () => 'test-jwt-token-v1';
  apiClient.get = (async () => ({
    id: 901,
    registrationId: 77,
    ownerNoc: 'UERG',
  })) as any;
  apiClient.delete = (async (p: string) => {
    deletes.push(p);
    return { id: 901, registrationId: 77 } as any;
  }) as any;
  apiClient.put = (async <T>(p: string, b?: unknown): Promise<T> => {
    puts.push({ path: p, body: b });
    return {
      application: { id: 77, applicationNumber: 'CR2026000077', companyType: 'Private Limited', constitutionType: 'Private Limited Company', status: 'DRAFT', currentStep: 6 },
      documents: [
        { id: 901, documentType: 'DIRECTOR_PAN', status: 'UPLOADED' },
        { id: 901, documentType: 'PASSPORT_PHOTO', status: 'UPLOADED' },
        { id: 901, documentType: 'MOA_DOCUMENT', status: 'UPLOADED' },
        { id: 901, documentType: 'AOA_DOCUMENT', status: 'UPLOADED' },
      ],
    } as unknown as T;
  }) as any;

  class MockFormData {
    entries: [string, any][] = [];
    append(k: string, v: any) { this.entries.push([k, v]); }
  }
  class MockXhr {
    method = '';
    url = '';
    headers: Record<string, string> = {};
    status = 200;
    responseText = '';
    onload: (() => void) | null = null;
    open(m: string, u: string) { this.method = m; this.url = u; }
    setRequestHeader(k: string, v: string) { this.headers[k] = v; }
    send(body?: any) {
      const fields = Array.isArray(body?.entries) ? body.entries.map((e: any[]) => String(e[0])) : [];
      uploads.push({ url: this.url, auth: this.headers.Authorization || '', fields });
      this.responseText = JSON.stringify({ id: 901, registrationId: 77, passportPhoto: 'iVBORw0KGgo=' });
      this.onload?.();
    }
  }
  (globalThis as any).FormData = MockFormData;
  (globalThis as any).XMLHttpRequest = MockXhr;

  try {
    store.updateDocumentStatus('doc-pan', 'Uploaded', 'file:///pan.pdf', 'pan.pdf', '120 KB', 'application/pdf');
    store.updateDocumentStatus('doc-aadhaar', 'Uploaded', 'file:///id.jpg', 'id.jpg', '200 KB', 'image/jpeg');
    store.updateDocumentStatus('doc-photo', 'Uploaded', 'file:///photo.jpg', 'photo.jpg', '90 KB', 'image/jpeg');
    store.updateDocumentStatus('doc-address', 'Uploaded', 'file:///office.pdf', 'office.pdf', '180 KB', 'application/pdf');
    store.updateDocumentStatus('doc-utility', 'Uploaded', 'file:///bill.pdf', 'bill.pdf', '140 KB', 'application/pdf');
    store.updateDocumentStatus('doc-moa', 'Uploaded', 'file:///moa.pdf', 'moa.pdf', '300 KB', 'application/pdf');
    store.updateDocumentStatus('doc-aoa', 'Uploaded', 'file:///aoa.pdf', 'aoa.pdf', '310 KB', 'application/pdf');

    await persistCompanyRegistrationStep(5, 6);

    assert.equal(deletes.length, 1);
    assert.equal(deletes[0], '/api/v1/company-registrations/77/documents/ownerNoc');
    assert.equal(uploads.length, 1);
    assert.equal(uploads[0].auth, 'Bearer test-jwt-token-v1');
    assert.ok(uploads[0].url.endsWith('/api/v1/company-registrations/77/documents'));
    assert.deepEqual(uploads[0].fields, [
      'panCard',
      'identityAddressProof',
      'passportPhoto',
      'officeAddressProof',
      'officeUtilityBill',
      'moaDocument',
      'aoaDocument',
    ]);
    assert.equal(puts.length, 1);
    assert.equal(puts[0].path, '/api/v1/company-registrations/77');
    assert.equal(puts[0].body.currentStep, 6);

    const docsAfter = useCompanyRegistrationStore.getState().draft.documents;
    assert.equal(docsAfter.find((d) => d.id === 'doc-pan')?.backendDocumentId, 901);
    assert.equal(docsAfter.find((d) => d.id === 'doc-photo')?.backendDocumentId, 901);
    assert.equal(docsAfter.find((d) => d.id === 'doc-moa')?.backendDocumentId, 901);
    assert.equal(docsAfter.find((d) => d.id === 'doc-aoa')?.backendDocumentId, 901);
  } finally {
    apiClient.get = origGet;
    apiClient.put = origPut;
    apiClient.delete = origDel;
    tokenRefreshManager.getValidAccessToken = origToken;
    (globalThis as any).XMLHttpRequest = origXhr;
    (globalThis as any).FormData = origFormData;
  }
});

test('3. My Applications fetches V1 submissions, decodes GST-style Base64 DTO, and falls back to /content', async () => {
  const origList = companyRegistrationV1Api.listRegistrations;
  const origReview = companyRegistrationV1Api.getRegistration;
  const origDocs = companyRegistrationV1Api.getDocuments;
  const origToken = tokenRefreshManager.getValidAccessToken;
  const origFetch = globalThis.fetch;

  companyRegistrationV1Api.listRegistrations = async () => [
    { id: 10, applicationNumber: 'CR2026000010', companyType: 'Public Limited', constitutionType: 'Public Limited Company', status: 'DRAFT' },
    { id: 88, applicationNumber: 'CR2026000088', companyType: 'Private Limited', constitutionType: 'Private Limited Company', status: 'SUBMITTED', createdAt: '2026-11-20T10:00:00' },
  ];
  companyRegistrationV1Api.getRegistration = async (id) => ({
    application: { id: Number(id), applicationNumber: 'CR2026000088', companyType: 'Private Limited', constitutionType: 'Private Limited Company', status: 'SUBMITTED' },
    companyDetails: { primaryActivity: 'SaaS', nicCode: '62011', proposedName1: 'SkyNet Pvt Ltd', proposedName2: 'SkyCloud Pvt Ltd' },
    registeredOffice: { addressLine: '12 MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001', companyEmail: 'ops@skynet.in', companyMobile: '9876543210' },
    documents: [
      { id: 301, documentType: 'DIRECTOR_PAN', name: 'PAN Card', fileSize: 1024, mimeType: 'application/pdf', status: 'UPLOADED' },
      { id: 301, documentType: 'PASSPORT_PHOTO', name: 'Passport Photo', fileSize: 512, mimeType: 'image/png', status: 'UPLOADED' },
    ],
  });
  companyRegistrationV1Api.getDocuments = async () => ({
    id: 301,
    registrationId: 88,
    passportPhoto: 'iVBORw0KGgoAAAANSUhEUg==',
  });
  tokenRefreshManager.getValidAccessToken = async () => 'preview-jwt-token';

  let fetchedAuth = '';
  let fetchedUrl = '';
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    fetchedUrl = url;
    fetchedAuth = String((init?.headers as Record<string, string>)?.Authorization || '');
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/pdf' },
      arrayBuffer: async () => new TextEncoder().encode('PDF').buffer,
    } as any;
  }) as any;

  try {
    const apps = await appMapper.fetchCompanyRegistrationApplications();
    assert.equal(apps.length, 1);
    assert.equal(apps[0].id, 'CR2026000088');
    assert.equal(apps[0].formData?.companyRegistrationId, '88');
    assert.equal(apps[0].formData?.companyEmail, 'ops@skynet.in');
    assert.equal(apps[0].formData?.companyMobile, '9876543210');
    assert.equal(apps[0].documents.length, 2);

    const photoUri = await fetchDocumentDataUri('company-registration', apps[0].formData, 'Passport Photo');
    assert.equal(photoUri, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==');

    const panUri = await fetchDocumentDataUri('company-registration', apps[0].formData, 'PAN Card');
    assert.ok(fetchedUrl.endsWith('/api/v1/company-registrations/88/documents/panCard/content'));
    assert.equal(fetchedAuth, 'Bearer preview-jwt-token');
    assert.equal(panUri, 'data:application/pdf;base64,UERG');
    assert.equal(mappers.deriveCompanyClass({ companyType: 'Public Limited' } as any), 'Public');
  } finally {
    companyRegistrationV1Api.listRegistrations = origList;
    companyRegistrationV1Api.getRegistration = origReview;
    companyRegistrationV1Api.getDocuments = origDocs;
    tokenRefreshManager.getValidAccessToken = origToken;
    globalThis.fetch = origFetch;
  }
});

test('4. CTO constraints: file lengths < 400/500, zero loops, zero inline CSS, and wired UI entrypoints', () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const filesUnder400 = [
    '../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx',
    '../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.styles.ts',
    '../../modules/company-registration/store/companyRegistrationSlice.ts',
    '../../modules/company-registration/store/companyRegistrationStoreHelpers.ts',
    '../../modules/company-registration/services/companyRegistrationV1Types.ts',
    '../../modules/company-registration/services/companyRegistrationV1Api.ts',
    '../../modules/company-registration/services/companyRegistrationV1Mappers.ts',
    '../../modules/company-registration/hooks/useCompanyRegistrationWorkflow.ts',
    '../../modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts',
    '../../modules/company-registration/hooks/useRegistrationStatus.ts',
    '../../modules/applications/services/companyRegistrationAppMapper.ts',
    '../../modules/applications/services/applicationService.ts',
    '../../modules/applications/services/applicationDocUriHelper.ts',
  ];

  const newAndEditedFiles = [...filesUnder400];

  filesUnder400.forEach((rel) => {
    const content = fs.readFileSync(path.resolve(testDir, rel), 'utf8');
    const lines = content.split('\n').length;
    assert.ok(lines < 400, `${path.basename(rel)} must stay < 400 lines (got ${lines})`);
  });

  newAndEditedFiles.forEach((rel) => {
    const full = path.resolve(testDir, rel);
    const content = fs.readFileSync(full, 'utf8');
    assert.ok(content.split('\n').length < 500, `${path.basename(rel)} exceeds 500 lines`);
    if (rel.endsWith('.tsx')) {
      assert.equal(/style=\{\{/.test(content), false, `${path.basename(rel)} must have zero inline style={{`);
    }
  });

  const loopRegex = /\b(for|while)\s*\(/;
  const newOnlyFiles = [
    '../../modules/company-registration/store/companyRegistrationStoreHelpers.ts',
    '../../modules/company-registration/services/companyRegistrationV1Types.ts',
    '../../modules/company-registration/services/companyRegistrationV1Api.ts',
    '../../modules/company-registration/services/companyRegistrationV1Mappers.ts',
    '../../modules/company-registration/hooks/useCompanyRegistrationWorkflow.ts',
    '../../modules/applications/services/companyRegistrationAppMapper.ts',
  ];
  newOnlyFiles.forEach((rel) => {
    const content = fs.readFileSync(path.resolve(testDir, rel), 'utf8');
    assert.equal(loopRegex.test(content), false, `${path.basename(rel)} must contain zero for/while loops`);
  });

  const screenSrc = fs.readFileSync(path.resolve(testDir, filesUnder400[0]), 'utf8');
  assert.ok(screenSrc.includes('persistCompanyRegistrationStep(currentStep, 6)'), 'Update and Continue must persist step via V1 PUT');
  assert.ok(screenSrc.includes('persistCompanyRegistrationStep(currentStep, nextStep)'), 'Continue must persist step via V1 POST/PUT');
  assert.ok(screenSrc.includes('persistCompanyRegistrationStep(3, 4)'), 'Step 3 Save & Continue alert must persist Step 3 via V1 PUT');
});

test('5. Sync assigns distinct backendPersonId values to two directors even if they share a test PAN', async () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();
  store.setCompanyType('Private Limited');
  store.addDirector({
    id: 'dir-1',
    name: 'Anuuuuu',
    pan: 'EFTPA8504R',
    dob: '26-11-1997',
    designation: 'Goood',
    email: 'a@gmail.com',
    phone: '9646466464',
    din: '99999999',
  });
  store.addDirector({
    id: 'dir-2',
    name: 'Mppppp',
    pan: 'EFTPA8504R',
    dob: '01-11-2000',
    designation: 'Sooooo',
    email: 'honey@gmail.com',
    phone: '9444646646',
    din: '35800052',
  });

  const payload = mappers.buildPersonsV1(useCompanyRegistrationStore.getState().draft);
  assert.equal(payload.length, 2);
  assert.equal(payload[0].name, 'Anuuuuu');
  assert.equal(payload[1].name, 'Mppppp');

  store.applyReviewResponseSync({
    application: {
      id: 99,
      applicationNumber: 'CR2026000099',
      companyType: 'Private Limited',
      constitutionType: 'Private Limited Company',
      status: 'IN_PROGRESS',
      currentStep: 4,
    },
    persons: [
      { id: 101, personType: 'DIRECTOR', name: 'Anuuuuu', pan: 'EFTPA8504R', email: 'a@gmail.com' },
      { id: 102, personType: 'DIRECTOR', name: 'Mppppp', pan: 'EFTPA8504R', email: 'honey@gmail.com' },
    ],
    shareholdings: [],
    documents: [],
  });

  const syncedDirs = useCompanyRegistrationStore.getState().draft.directors;
  assert.equal(syncedDirs[0].backendPersonId, 101);
  assert.equal(syncedDirs[1].backendPersonId, 102);
});
