import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  processAllocatedSharesChange,
  validateAllocatedShares,
  formatTotalAllocationExcessError,
  getShareholdingSuccessSubtitle,
  computeAuthorisedShares,
  computeSubscribedCapital,
  formatCapitalShares,
  formatCapitalCurrency,
  MAX_ALLOCATED_SHARES_DIGITS,
} from '../../shared/validators/capitalValidator';
import { validateRegistrationStep } from '../../modules/company-registration/validation/companyStepValidation';
import type { CompanyRegistrationDraft } from '../../modules/company-registration/types/registration.types';

const createAllocatedSharesDraft = (
  directorShares: number | string = 10000,
  authCapital = 100000,
  faceValue = 10
): CompanyRegistrationDraft => ({
  company: {
    companyType: 'Private Limited',
    companyClass: 'Private',
    companyCategory: 'Company limited by Shares',
    companySubCategory: 'Indian Non-Government Company',
    primaryActivity: 'Software development services',
    nicCode: '62011',
    proposedName1: 'TechEdge Solutions',
    proposedName2: 'EdgeTech Systems',
    nameSuffix: 'Private Limited',
    registeredAddressLine: '123 MG Road',
    registeredCity: 'Bengaluru',
    registeredState: 'Karnataka',
    registeredPincode: '560001',
    premisesOwnership: 'Owned',
    companyEmail: 'contact@techedge.com',
    companyMobile: '9876543210',
    authorizedCapital: authCapital,
    paidUpCapital: authCapital,
    numberOfShares: faceValue > 0 ? Math.floor(authCapital / faceValue) : 0,
    faceValuePerShare: faceValue,
  },
  directors: [
    {
      id: 'dir-1',
      name: 'Ramesh Kumar',
      email: 'ramesh@example.com',
      phone: '9876543210',
      pan: 'ABCDE1234F',
      dob: '1985-05-15',
      din: '12345678',
      designation: 'Director',
      isAuthorizedSignatory: true,
      numberOfShares: directorShares as number,
      amountSubscribed: typeof directorShares === 'number' ? directorShares * faceValue : 0,
      panDocName: 'pan.pdf',
      panDocUri: 'file:///pan.pdf',
    },
  ],
  documents: [],
});

test('1. processAllocatedSharesChange: allows valid positive whole numbers and empty input', () => {
  const res1 = processAllocatedSharesChange('5000', 10000);
  assert.equal(res1.sanitized, '5000');
  assert.equal(res1.error, null);
  assert.equal(res1.numericValue, 5000);

  // Normalizes leading zeroes
  const res2 = processAllocatedSharesChange('0500', 10000);
  assert.equal(res2.sanitized, '500');
  assert.equal(res2.error, null);
  assert.equal(res2.numericValue, 500);

  // Empty string returns clean empty state without errors to preserve typing/deletion
  const resEmpty = processAllocatedSharesChange('', 10000);
  assert.equal(resEmpty.sanitized, '');
  assert.equal(resEmpty.error, null);
  assert.equal(resEmpty.numericValue, 0);
});

test('2. processAllocatedSharesChange: Bug 2 - blocks non-numeric characters with field-specific message', () => {
  // Letters
  const resLetter = processAllocatedSharesChange('100a', 10000);
  assert.equal(resLetter.error, 'Allocated Shares must contain digits only.');
  assert.equal(resLetter.sanitized, '100');

  // Decimals
  const resDecimal = processAllocatedSharesChange('100.5', 10000);
  assert.equal(resDecimal.error, 'Allocated Shares must contain digits only.');

  // Negative sign
  const resNegative = processAllocatedSharesChange('-50', 10000);
  assert.equal(resNegative.error, 'Allocated Shares must contain digits only.');

  // Emojis and whitespace
  const resEmoji = processAllocatedSharesChange('100 😊', 10000);
  assert.equal(resEmoji.error, 'Allocated Shares must contain digits only.');

  const resSpace = processAllocatedSharesChange('10 00', 10000);
  assert.equal(resSpace.error, 'Allocated Shares must contain digits only.');
});

test('3. processAllocatedSharesChange: Bug 3 - immediately blocks zero with specific error message', () => {
  const resZero = processAllocatedSharesChange('0', 10000);
  assert.equal(resZero.error, 'Allocated Shares must be greater than zero.');
  assert.equal(resZero.sanitized, '0');
  assert.equal(resZero.numericValue, 0);

  const resMultiZero = processAllocatedSharesChange('000', 10000);
  assert.equal(resMultiZero.error, 'Allocated Shares must be greater than zero.');
});

test('4. processAllocatedSharesChange: Bug 1 - enforces numeric limits and Authorised Shares bounds', () => {
  // Exceeds total Authorised Shares (10,000)
  const resExceedAuth = processAllocatedSharesChange('15000', 10000);
  assert.equal(resExceedAuth.error, 'Allocated Shares cannot exceed the total Authorised Shares.');
  assert.equal(resExceedAuth.sanitized, '15000');
  assert.equal(resExceedAuth.numericValue, 15000);

  // Equal to total Authorised Shares is valid
  const resExactAuth = processAllocatedSharesChange('10000', 10000);
  assert.equal(resExactAuth.error, null);
  assert.equal(resExactAuth.numericValue, 10000);

  // Technical limit (12 digits)
  const longInput = '123456789012345'; // 15 digits
  const resLimit = processAllocatedSharesChange(longInput, 1e14);
  assert.equal(resLimit.error, 'Allocated Shares exceeds the permitted limit.');
  assert.equal(resLimit.sanitized.length, MAX_ALLOCATED_SHARES_DIGITS);
});

test('5. validateAllocatedShares: validates digits, limits, positivity, and requiredness', () => {
  // Valid
  assert.equal(validateAllocatedShares(5000, 10000), null);
  assert.equal(validateAllocatedShares('5000', 10000), null);

  // Zero
  assert.equal(validateAllocatedShares(0, 10000), 'Allocated Shares must be greater than zero.');
  assert.equal(validateAllocatedShares('0', 10000), 'Allocated Shares must be greater than zero.');

  // Non-numeric
  assert.equal(validateAllocatedShares('100a', 10000), 'Allocated Shares must contain digits only.');
  assert.equal(validateAllocatedShares('100.5', 10000), 'Allocated Shares must contain digits only.');
  assert.equal(validateAllocatedShares('-100', 10000), 'Allocated Shares must contain digits only.');
  assert.equal(validateAllocatedShares('100 😊', 10000), 'Allocated Shares must contain digits only.');

  // Exceeds Authorised Shares
  assert.equal(validateAllocatedShares(15000, 10000), 'Allocated Shares cannot exceed the total Authorised Shares.');

  // Exceeds 12 digits
  assert.equal(validateAllocatedShares('1234567890123', 1e14), 'Allocated Shares exceeds the permitted limit.');

  // Missing / empty
  assert.equal(validateAllocatedShares('', 10000, true), 'Please enter allocated shares for this shareholder.');
  assert.equal(validateAllocatedShares(null, 10000, true), 'Please enter allocated shares for this shareholder.');
  assert.equal(validateAllocatedShares(undefined, 10000, true), 'Please enter allocated shares for this shareholder.');
  assert.equal(validateAllocatedShares('', 10000, false), null);
});

test('6. formatTotalAllocationExcessError: calculates exact excess and formats message correctly', () => {
  // Prompt exact example: 800 allocated vs 750 authorised -> 50 shares excess
  const msg = formatTotalAllocationExcessError(800, 750);
  assert.equal(
    msg,
    'Total allocated shares (800) exceed authorised shares (750) by 50 shares. Please reduce the allocations.'
  );

  // Equal or less than authorised shares -> returns null (no error)
  assert.equal(formatTotalAllocationExcessError(750, 750), null);
  assert.equal(formatTotalAllocationExcessError(500, 750), null);

  // Large numbers with Indian formatting
  const msgLarge = formatTotalAllocationExcessError(125000, 100000);
  assert.equal(
    msgLarge,
    'Total allocated shares (1,25,000) exceed authorised shares (1,00,000) by 25,000 shares. Please reduce the allocations.'
  );
});

test('7. Step 4 Part 2 Bug 1: blocks Continue when a shareholder has empty allocation and shows inline error', () => {
  const draft = createAllocatedSharesDraft(5000, 100000, 10); // Auth shares = 10,000
  // Add second director with missing/empty allocation
  draft.directors.push({
    id: 'dir-2',
    name: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '9876543211',
    pan: 'FGHIJ5678K',
    dob: '1990-08-20',
    din: '87654321',
    designation: 'Director',
    isAuthorizedSignatory: false,
    numberOfShares: undefined as unknown as number,
    amountSubscribed: 0,
    panDocName: 'pan2.pdf',
    panDocUri: 'file:///pan2.pdf',
  });

  const res = validateRegistrationStep(4, draft);
  assert.equal(res.valid, false);
  // Identifies director 2 with missing allocation
  assert.equal(res.fieldErrors['dir_dir-2_shares'], 'Please enter allocated shares for this shareholder.');
  // Director 1 is preserved and has no error
  assert.equal(res.fieldErrors['dir_dir-1_shares'], undefined);

  // When second director enters valid shares (e.g. 5,000), navigation passes
  draft.directors[1].numberOfShares = 5000;
  draft.directors[1].amountSubscribed = 50000;
  const resValid = validateRegistrationStep(4, draft);
  assert.equal(resValid.valid, true);
  assert.equal(Object.keys(resValid.fieldErrors).length, 0);
});

test('8. Step 4 Part 2 Bug 2: blocks Continue when total allocation exceeds Authorised Shares with exact banner', () => {
  // Authorised Shares = 750 (authCapital = 7500, faceValue = 10)
  const draft = createAllocatedSharesDraft(500, 7500, 10);
  draft.directors.push({
    id: 'dir-2',
    name: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '9876543211',
    pan: 'FGHIJ5678K',
    dob: '1990-08-20',
    din: '87654321',
    designation: 'Director',
    isAuthorizedSignatory: false,
    numberOfShares: 300,
    amountSubscribed: 3000,
    panDocName: 'pan2.pdf',
    panDocUri: 'file:///pan2.pdf',
  });

  // Total allocated = 500 + 300 = 800 shares vs 750 authorised shares
  const res = validateRegistrationStep(4, draft);
  assert.equal(res.valid, false);
  assert.equal(
    res.fieldErrors.shareholdingTotal,
    'Total allocated shares (800) exceed authorised shares (750) by 50 shares. Please reduce the allocations.'
  );

  // Neither director individually exceeds 750
  assert.equal(res.fieldErrors['dir_dir-1_shares'], undefined);
  assert.equal(res.fieldErrors['dir_dir-2_shares'], undefined);

  // When allocations are reduced (e.g. 500 + 250 = 750), Continue is permitted
  draft.directors[1].numberOfShares = 250;
  draft.directors[1].amountSubscribed = 2500;
  const resValid = validateRegistrationStep(4, draft);
  assert.equal(resValid.valid, true);
  assert.equal(resValid.fieldErrors.shareholdingTotal, undefined);
});

test('9. Step 4 validation integration: blocks zero, non-numeric, and excessive allocations on Continue', () => {
  // Valid draft with 10,000 shares out of 10,000 authorised shares
  const validDraft = createAllocatedSharesDraft(10000, 100000, 10);
  const resValid = validateRegistrationStep(4, validDraft);
  assert.equal(resValid.valid, true);
  assert.equal(Object.keys(resValid.fieldErrors).length, 0);

  // Bug 3: Zero allocated shares blocks Continue
  const zeroDraft = createAllocatedSharesDraft(0, 100000, 10);
  const resZero = validateRegistrationStep(4, zeroDraft);
  assert.equal(resZero.valid, false);
  assert.equal(resZero.fieldErrors['dir_dir-1_shares'], 'Allocated Shares must be greater than zero.');

  // Bug 2: Non-numeric / special chars in allocated shares
  const invalidDraft = createAllocatedSharesDraft('100a' as unknown as number, 100000, 10);
  const resInvalid = validateRegistrationStep(4, invalidDraft);
  assert.equal(resInvalid.valid, false);
  assert.equal(resInvalid.fieldErrors['dir_dir-1_shares'], 'Allocated Shares must contain digits only.');

  // Bug 1: Allocated shares exceeds Authorised Shares
  const excessDraft = createAllocatedSharesDraft(15000, 100000, 10); // 15,000 shares vs 10,000 auth shares
  const resExcess = validateRegistrationStep(4, excessDraft);
  assert.equal(resExcess.valid, false);
  assert.equal(
    resExcess.fieldErrors['dir_dir-1_shares'],
    'Allocated Shares cannot exceed the total Authorised Shares.'
  );

  // OPC company type bypasses multi-director shareholding checks
  const opcDraft = createAllocatedSharesDraft(0, 100000, 10);
  opcDraft.company.companyType = 'One Person Company (OPC)';
  const resOpc = validateRegistrationStep(4, opcDraft);
  assert.equal(resOpc.valid, true);
});

test('10. Part 3 Bug 1: Large shareholding summary formatting and Indian number notation', () => {
  // Example from prompt:
  // Total Subscribed Shares: 1,25,000, Face Value: ₹10, Total Subscribed Capital: ₹12,50,000
  const totalShares = 125000;
  const faceValue = 10;
  const authCapital = 2000000; // 20 Lakhs auth capital

  const formattedShares = formatCapitalShares(totalShares);
  assert.equal(formattedShares, '1,25,000 shares');

  const subscribedCapital = computeSubscribedCapital(false, authCapital, totalShares, faceValue);
  assert.equal(subscribedCapital, 1250000);

  const formattedCapital = formatCapitalCurrency(subscribedCapital);
  assert.equal(formattedCapital, '₹12,50,000');
});

test('11. Part 3 Bug 2: Test scenario - exact calculation and success banner text', () => {
  // Test scenario from prompt:
  // Authorised Capital: ₹6,000, Face Value per Share: ₹8, Authorised Shares: 750
  // Shareholder 1: 9 shares, Shareholder 2: 8 shares
  // Total Allocated Shares: 17, Subscribed Capital: ₹136
  const authCapital = 6000;
  const faceValue = 8;
  const authShares = computeAuthorisedShares(authCapital, faceValue);
  assert.equal(authShares, 750);

  const dir1Shares = 9;
  const dir2Shares = 8;
  const totalAllocated = dir1Shares + dir2Shares;
  assert.equal(totalAllocated, 17);

  const subscribedCap = computeSubscribedCapital(false, authCapital, totalAllocated, faceValue);
  assert.equal(subscribedCap, 136);

  // Success message and subtitle matching prompt requirement:
  // "Capital and share allocation validated successfully."
  // "17 of 750 authorised shares allocated. Total subscribed capital: ₹136."
  const subtitle = getShareholdingSuccessSubtitle(totalAllocated, authShares, subscribedCap, false);
  assert.equal(subtitle, '17 of 750 authorised shares allocated. Total subscribed capital: ₹136.');

  // Validate that Step 4 passes cleanly for this scenario
  const draft = createAllocatedSharesDraft(dir1Shares, authCapital, faceValue);
  draft.directors.push({
    id: 'dir-2',
    name: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '9876543211',
    pan: 'FGHIJ5678K',
    dob: '1990-08-20',
    din: '87654321',
    designation: 'Director',
    isAuthorizedSignatory: false,
    numberOfShares: dir2Shares,
    amountSubscribed: dir2Shares * faceValue,
    panDocName: 'pan2.pdf',
    panDocUri: 'file:///pan2.pdf',
  });

  const res = validateRegistrationStep(4, draft);
  assert.equal(res.valid, true);
  assert.equal(Object.keys(res.fieldErrors).length, 0);
});

test('12. Bug 2: AC = ₹1, FV = ₹999 reproduction blocks Continue with specific error and zero shares', () => {
  const draft = createAllocatedSharesDraft(1, 1, 999);
  const res = validateRegistrationStep(4, draft);
  assert.equal(res.valid, false);
  assert.equal(res.fieldErrors.faceValuePerShare, 'Authorised Capital must be at least equal to Face Value per Share.');
  assert.equal(computeAuthorisedShares(1, 999), 0);
  const firstMsg = Object.values(res.fieldErrors).find((msg) => !!msg);
  assert.equal(firstMsg, 'Authorised Capital must be at least equal to Face Value per Share.');
});

test('13. Bug 1: AC not exactly divisible by FV blocks Continue with divisibility error', () => {
  const draft = createAllocatedSharesDraft(33, 100, 3);
  const res = validateRegistrationStep(4, draft);
  assert.equal(res.valid, false);
  assert.equal(res.fieldErrors.faceValuePerShare, 'Authorised Capital must be exactly divisible by Face Value per Share.');
  assert.equal(computeAuthorisedShares(100, 3), 0);
});

test('14. Bug 3: Cleared required fields block Continue and display required errors without cached values', () => {
  const draft = createAllocatedSharesDraft(1000, 10000, 10);
  // Clear required fields
  draft.company.authorizedCapital = undefined;
  draft.company.faceValuePerShare = undefined;

  const res = validateRegistrationStep(4, draft);
  assert.equal(res.valid, false);
  assert.equal(res.fieldErrors.authorizedCapital, 'Please enter Authorised Capital.');
  assert.equal(res.fieldErrors.faceValuePerShare, 'Please enter Face Value per Share.');
  assert.equal(draft.company.authorizedCapital, undefined);
  assert.equal(draft.company.faceValuePerShare, undefined);
});
