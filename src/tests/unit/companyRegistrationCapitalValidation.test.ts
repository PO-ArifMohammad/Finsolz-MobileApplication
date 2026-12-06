import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  processCapitalAmountChange,
  sanitizeCapitalOnBlur,
  validateCapitalNumeric,
  validateFaceValueAgainstCapital,
  computeAuthorisedShares,
  computeSubscribedCapital,
  formatCapitalShares,
  formatCapitalCurrency,
  DEFAULT_AUTH_CAPITAL_LIMITS,
  DEFAULT_FACE_VALUE_LIMITS,
  UNSUPPORTED_CHARS_MSG,
} from '../../shared/validators/capitalValidator';
import { validateRegistrationStep } from '../../modules/company-registration/validation/companyStepValidation';
import type { CompanyRegistrationDraft } from '../../modules/company-registration/types/registration.types';

const createBaseDraft = (): CompanyRegistrationDraft => ({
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
    authorizedCapital: 100000,
    paidUpCapital: 100000,
    numberOfShares: 10000,
    faceValuePerShare: 10,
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
      numberOfShares: 10000,
      amountSubscribed: 100000,
      panDocName: 'pan.pdf',
      panDocUri: 'file:///pan.pdf',
    },
  ],
  documents: [],
});

test('1. processCapitalAmountChange: handles valid integer and partial decimal typing without stripping dot', () => {
  const intRes = processCapitalAmountChange('100000', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(intRes.sanitized, '100000');
  assert.equal(intRes.error, null);
  assert.equal(intRes.numericValue, 100000);

  // Partial typing with dot preserved
  const partialRes = processCapitalAmountChange('100.', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(partialRes.sanitized, '100.');
  assert.equal(partialRes.error, null);
  assert.equal(partialRes.numericValue, 100);

  // Valid decimal
  const decRes = processCapitalAmountChange('100.5', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(decRes.sanitized, '100.5');
  assert.equal(decRes.error, null);
  assert.equal(decRes.numericValue, 100.5);

  const dec2Res = processCapitalAmountChange('100.50', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(dec2Res.sanitized, '100.50');
  assert.equal(dec2Res.error, null);
  assert.equal(dec2Res.numericValue, 100.5);
});

test('2. processCapitalAmountChange: immediately blocks emojis, negative signs, spaces, and letters', () => {
  // Emoji
  const emojiRes = processCapitalAmountChange('1000😊', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(emojiRes.sanitized, '1000');
  assert.equal(emojiRes.error, UNSUPPORTED_CHARS_MSG);

  // Negative sign
  const negRes = processCapitalAmountChange('-500', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(negRes.sanitized, '500');
  assert.equal(negRes.error, 'Authorised Capital must be a positive number.');

  // Spaces
  const spaceRes = processCapitalAmountChange(' 500 ', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(spaceRes.sanitized, '500');
  assert.equal(spaceRes.error, UNSUPPORTED_CHARS_MSG);

  // Alphabets & special chars
  const alphaRes = processCapitalAmountChange('1000abc#', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(alphaRes.sanitized, '1000');
  assert.equal(alphaRes.error, UNSUPPORTED_CHARS_MSG);
});

test('3. processCapitalAmountChange: prevents multiple decimal points and restricts decimal precision', () => {
  // Multiple dots
  const multiDotRes = processCapitalAmountChange('100.5.2', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(multiDotRes.sanitized, '100.52');
  assert.equal(multiDotRes.error, 'Only one decimal point is allowed.');

  const doubleDotRes = processCapitalAmountChange('100..', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(doubleDotRes.sanitized, '100.');
  assert.equal(doubleDotRes.error, 'Only one decimal point is allowed.');

  // Exceeding 2 decimal places
  const excessDecRes = processCapitalAmountChange('100.555', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(excessDecRes.sanitized, '100.55');
  assert.equal(excessDecRes.error, 'Maximum 2 decimal places allowed.');
});

test('4. processCapitalAmountChange: enforces integer length limits for capital and face value', () => {
  // Authorised Capital max 12 integer digits
  const longAuth = '1234567890123'; // 13 digits
  const authRes = processCapitalAmountChange(longAuth, DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(authRes.sanitized, '123456789012');
  assert.equal(authRes.error, 'Authorised Capital cannot exceed 12 digits.');

  // Face value max 5 integer digits
  const longFace = '123456'; // 6 digits
  const faceRes = processCapitalAmountChange(longFace, DEFAULT_FACE_VALUE_LIMITS, 'Face Value per Share');
  assert.equal(faceRes.sanitized, '12345');
  assert.equal(faceRes.error, 'Face Value per Share cannot exceed 5 digits.');
});

test('5. processCapitalAmountChange: clears error when valid input is subsequently typed', () => {
  // Initial invalid input
  const invalid = processCapitalAmountChange('500a', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.notEqual(invalid.error, null);

  // Correction
  const valid = processCapitalAmountChange('5000', DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
  assert.equal(valid.error, null);
  assert.equal(valid.sanitized, '5000');
  assert.equal(valid.numericValue, 5000);
});

test('6. sanitizeCapitalOnBlur: trims trailing dots and leading zeroes cleanly', () => {
  assert.equal(sanitizeCapitalOnBlur('100.', DEFAULT_AUTH_CAPITAL_LIMITS), '100');
  assert.equal(sanitizeCapitalOnBlur('100.50', DEFAULT_AUTH_CAPITAL_LIMITS), '100.50');
  assert.equal(sanitizeCapitalOnBlur('0100', DEFAULT_AUTH_CAPITAL_LIMITS), '100');
  assert.equal(sanitizeCapitalOnBlur('.', DEFAULT_AUTH_CAPITAL_LIMITS), '');
  assert.equal(sanitizeCapitalOnBlur('', DEFAULT_AUTH_CAPITAL_LIMITS), '');
});

test('7. validateCapitalNumeric: validates limits, decimals, and positivity', () => {
  // Valid amounts
  assert.equal(validateCapitalNumeric(100000, 'Authorised Capital', DEFAULT_AUTH_CAPITAL_LIMITS), null);
  assert.equal(validateCapitalNumeric('100000.50', 'Authorised Capital', DEFAULT_AUTH_CAPITAL_LIMITS), null);
  assert.equal(validateCapitalNumeric(10, 'Face Value per Share', DEFAULT_FACE_VALUE_LIMITS), null);

  // Missing or empty
  assert.equal(validateCapitalNumeric('', 'Authorised Capital'), 'Please enter Authorised Capital.');
  assert.equal(validateCapitalNumeric(undefined, 'Authorised Capital'), 'Please enter Authorised Capital.');

  // Zero or negative
  assert.equal(validateCapitalNumeric(0, 'Authorised Capital'), 'Please enter Authorised Capital.');
  assert.equal(validateCapitalNumeric(-100, 'Authorised Capital'), 'Authorised Capital must be a positive number.');

  // Emojis or invalid characters
  assert.equal(validateCapitalNumeric('10000😊', 'Authorised Capital'), UNSUPPORTED_CHARS_MSG);
  assert.equal(validateCapitalNumeric('10000abc', 'Authorised Capital'), UNSUPPORTED_CHARS_MSG);

  // Excess decimals
  assert.equal(validateCapitalNumeric('100.123', 'Authorised Capital', DEFAULT_AUTH_CAPITAL_LIMITS), 'Maximum 2 decimal places allowed.');

  // Excess length
  assert.equal(validateCapitalNumeric('1234567890123', 'Authorised Capital', DEFAULT_AUTH_CAPITAL_LIMITS), 'Authorised Capital cannot exceed 12 digits.');
  assert.equal(validateCapitalNumeric('123456', 'Face Value per Share', DEFAULT_FACE_VALUE_LIMITS), 'Face Value per Share cannot exceed 5 digits.');
});

test('8. Step 4 (Capital & Shareholding) integration in validateRegistrationStep', () => {
  const draft = createBaseDraft();

  // Valid draft passes
  const validRes = validateRegistrationStep(4, draft);
  assert.equal(validRes.valid, true);
  assert.deepEqual(validRes.fieldErrors, {});

  // Invalid Authorised Capital blocks Step 4
  const invalidDraft = createBaseDraft();
  invalidDraft.company.authorizedCapital = 0;
  const invalidRes = validateRegistrationStep(4, invalidDraft);
  assert.equal(invalidRes.valid, false);
  assert.ok(invalidRes.fieldErrors.authorizedCapital);

  // Mismatch between shares * face value and authorized capital
  const mismatchDraft = createBaseDraft();
  mismatchDraft.company.authorizedCapital = 100000;
  mismatchDraft.company.numberOfShares = 5000;
  mismatchDraft.company.faceValuePerShare = 10;
  const mismatchRes = validateRegistrationStep(4, mismatchDraft);
  assert.equal(mismatchRes.valid, false);
  assert.ok(mismatchRes.fieldErrors.authorizedCapital);
});

test('9. validateFaceValueAgainstCapital: compares Face Value per Share with Authorised Capital', () => {
  // Face Value > Authorised Capital -> returns field-specific error
  assert.equal(
    validateFaceValueAgainstCapital(50000, 10000),
    'Authorised Capital must be at least equal to Face Value per Share.'
  );
  assert.equal(
    validateFaceValueAgainstCapital('15000', '10000'),
    'Authorised Capital must be at least equal to Face Value per Share.'
  );

  // Authorised Capital not exactly divisible by Face Value per Share
  assert.equal(
    validateFaceValueAgainstCapital(3, 100),
    'Authorised Capital must be exactly divisible by Face Value per Share.'
  );

  // Face Value == Authorised Capital -> valid (1 share of Face Value)
  assert.equal(validateFaceValueAgainstCapital(10000, 10000), null);
  assert.equal(validateFaceValueAgainstCapital('10000', '10000'), null);

  // Face Value < Authorised Capital and exactly divisible -> valid
  assert.equal(validateFaceValueAgainstCapital(10, 100000), null);
  assert.equal(validateFaceValueAgainstCapital('10', '100000'), null);

  // Empty or invalid numeric values do not trigger false relationship error
  assert.equal(validateFaceValueAgainstCapital('', 10000), null);
  assert.equal(validateFaceValueAgainstCapital(10, ''), null);
  assert.equal(validateFaceValueAgainstCapital(undefined, 10000), null);
  assert.equal(validateFaceValueAgainstCapital(10, null), null);
});

test('10. Face Value > Authorised Capital produces field-specific error instead of generic message on Continue', () => {
  const draft = createBaseDraft();
  draft.company.authorizedCapital = 10000;
  draft.company.faceValuePerShare = 50000;
  draft.company.numberOfShares = 0;

  const result = validateRegistrationStep(4, draft);
  assert.equal(result.valid, false);
  assert.equal(
    result.fieldErrors.faceValuePerShare,
    'Authorised Capital must be at least equal to Face Value per Share.'
  );

  // First error message shown to user is the field-specific message, NOT generic "Please fill all details"
  const firstErrorMsg = Object.values(result.fieldErrors).find((msg) => !!msg);
  assert.equal(firstErrorMsg, 'Authorised Capital must be at least equal to Face Value per Share.');

  // When corrected (Face Value <= Authorised Capital and shares equal 1,000 * 10 = 10,000)
  draft.company.authorizedCapital = 10000;
  draft.company.faceValuePerShare = 10;
  draft.company.numberOfShares = 1000;
  draft.company.paidUpCapital = 10000;
  draft.directors[0].numberOfShares = 1000;
  draft.directors[0].amountSubscribed = 10000;

  const correctedResult = validateRegistrationStep(4, draft);
  assert.equal(correctedResult.valid, true);
  assert.deepEqual(correctedResult.fieldErrors, {});
});

test('11. computeAuthorisedShares: guards division by zero, non-finite inputs, and approved limits', () => {
  // Normal & small valid calculations
  assert.equal(computeAuthorisedShares(10000, 10), 1000);
  assert.equal(computeAuthorisedShares(100000, 10), 10000);
  assert.equal(computeAuthorisedShares(1000000, 10), 100000);

  // Maximum approved values
  assert.equal(computeAuthorisedShares(999999999990, 10), 99999999999);

  // Divisibility guard: non-divisible amounts do not produce fractional shares
  assert.equal(computeAuthorisedShares(100, 3), 0);
  assert.equal(computeAuthorisedShares(1, 999), 0);

  // Division by zero & non-positive guards
  assert.equal(computeAuthorisedShares(10000, 0), 0);
  assert.equal(computeAuthorisedShares(0, 10), 0);
  assert.equal(computeAuthorisedShares(-10000, 10), 0);
  assert.equal(computeAuthorisedShares(10000, -10), 0);
  assert.equal(computeAuthorisedShares(NaN, 10), 0);
  assert.equal(computeAuthorisedShares(10000, NaN), 0);

  // Face Value > Authorised Capital guard
  assert.equal(computeAuthorisedShares(10000, 50000), 0);

  // Active validation error guard
  assert.equal(computeAuthorisedShares(100000, 10, true), 0);

  // Exceeding maximum capital limit guard
  assert.equal(computeAuthorisedShares(1e15, 10), 0);
});

test('12. computeSubscribedCapital: calculates accurately, avoiding floating-point precision errors', () => {
  // OPC: returns authorised capital directly
  assert.equal(computeSubscribedCapital(true, 100000, 10000, 10), 100000);
  assert.equal(computeSubscribedCapital(true, 0, 0, 10), 0);

  // Non-OPC: shares * face value
  assert.equal(computeSubscribedCapital(false, 100000, 10000, 10), 100000);

  // Precision check: avoids 0.30000000000000004 or similar float artifacts
  assert.equal(computeSubscribedCapital(false, 1000, 100, 3.33), 333);

  // Non-positive or error guards
  assert.equal(computeSubscribedCapital(false, 100000, 0, 10), 0);
  assert.equal(computeSubscribedCapital(false, 100000, 10000, 0), 0);
  assert.equal(computeSubscribedCapital(false, 100000, -10, 10), 0);
  assert.equal(computeSubscribedCapital(false, 100000, 10000, 10, true), 0);
});

test('13. formatCapitalShares: formats using Indian numbering without overflow or NaN', () => {
  assert.equal(formatCapitalShares(10000), '10,000 shares');
  assert.equal(formatCapitalShares(100000), '1,00,000 shares');
  assert.equal(formatCapitalShares(10000000), '1,00,00,000 shares');
  assert.equal(formatCapitalShares(99999999999), '99,99,99,99,999 shares');

  // Empty or invalid state
  assert.equal(formatCapitalShares(0), '—');
  assert.equal(formatCapitalShares(-100), '—');
  assert.equal(formatCapitalShares(NaN), '—');
  assert.equal(formatCapitalShares(null), '—');
  assert.equal(formatCapitalShares(undefined), '—');
});

test('14. formatCapitalCurrency: formats using Indian currency notation accurately', () => {
  assert.equal(formatCapitalCurrency(10000), '₹10,000');
  assert.equal(formatCapitalCurrency(100000), '₹1,00,000');
  assert.equal(formatCapitalCurrency(100000.5), '₹1,00,000.50');
  assert.equal(formatCapitalCurrency(999999999999), '₹9,99,99,99,99,999');

  // Empty or invalid state
  assert.equal(formatCapitalCurrency(0), '—');
  assert.equal(formatCapitalCurrency(-500), '—');
  assert.equal(formatCapitalCurrency(NaN), '—');
  assert.equal(formatCapitalCurrency(null), '—');
  assert.equal(formatCapitalCurrency(undefined), '—');
});
