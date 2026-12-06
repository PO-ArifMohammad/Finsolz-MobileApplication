import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validateDirectorDob,
  isValidDob,
  formatDobInput,
  directorSchema,
  validateOpcNominee,
  DOB_ERROR_MESSAGES,
} from '../../modules/company-registration/validation/directorSchema';
import { validatePromotersNavigationGuard } from '../../modules/company-registration/validation/directorGuard';
import { getInitialDraft } from '../../modules/company-registration/store/initialDraft';
import type { DirectorInfo } from '../../modules/company-registration/types/director.types';

const createTestDirector = (id: string, dob: string): DirectorInfo => ({
  id,
  name: 'Vikram Malhotra',
  pan: 'ABCPE1234F',
  dob,
  fatherName: 'Raj Malhotra',
  gender: 'Male',
  nationality: 'Indian',
  occupation: 'Business',
  educationalQualification: 'Post Graduate',
  designation: 'Director',
  category: 'Professional',
  email: 'vikram@example.com',
  phone: '9876543210',
  isResidentInIndia: true,
  sameAsPermanentAddress: true,
});

test('1. DOB error messages match GST Registration exactly', () => {
  assert.equal(DOB_ERROR_MESSAGES.EMPTY, 'Please enter your Date of Birth.');
  assert.equal(DOB_ERROR_MESSAGES.INVALID, 'Please enter a valid Date of Birth.');
  assert.equal(DOB_ERROR_MESSAGES.FUTURE, 'Date of Birth cannot be in the future.');
  assert.equal(DOB_ERROR_MESSAGES.UNDERAGE, 'You must be at least 18 years old to proceed.');
});

test('2. Empty or whitespace DOB produces empty error message', () => {
  assert.equal(validateDirectorDob(''), 'Please enter your Date of Birth.');
  assert.equal(validateDirectorDob(undefined), 'Please enter your Date of Birth.');
  assert.equal(validateDirectorDob('   '), 'Please enter your Date of Birth.');
  assert.equal(isValidDob(''), false);
  assert.equal(isValidDob('   '), false);
});

test('3. Future DOB produces future error message', () => {
  const futureYear = new Date().getFullYear() + 5;
  const futureDate = `15-08-${futureYear}`;
  assert.equal(validateDirectorDob(futureDate), 'Date of Birth cannot be in the future.');
  assert.equal(isValidDob(futureDate), false);
});

test('4. Under 18 years produces underage error message', () => {
  const currentYear = new Date().getFullYear();
  const minorDate = `15-08-${currentYear - 10}`;
  assert.equal(validateDirectorDob(minorDate), 'You must be at least 18 years old to proceed.');
  assert.equal(isValidDob(minorDate), false);
});

test('5. Exact 18th birthday boundary validation', () => {
  const fixedToday = new Date(2026, 7, 15); // 15-Aug-2026

  // Exactly 18 today: born 15-Aug-2008 -> valid
  assert.equal(validateDirectorDob('15-08-2008', fixedToday), null);
  assert.equal(isValidDob('15-08-2008'), true);

  // Turns 18 tomorrow: born 16-Aug-2008 -> 17 years and 364 days -> rejected
  assert.equal(
    validateDirectorDob('16-08-2008', fixedToday),
    'You must be at least 18 years old to proceed.'
  );

  // 18 years and 1 day old: born 14-Aug-2008 -> valid
  assert.equal(validateDirectorDob('14-08-2008', fixedToday), null);

  // 30 years old: born 15-08-1996 -> valid
  assert.equal(validateDirectorDob('15-08-1996', fixedToday), null);
});

test('6. Invalid date format and non-existent calendar dates', () => {
  assert.equal(validateDirectorDob('99-99-9999'), 'Please enter a valid Date of Birth.');
  assert.equal(validateDirectorDob('31-02-2000'), 'Please enter a valid Date of Birth.');
  assert.equal(validateDirectorDob('invalid-text'), 'Please enter a valid Date of Birth.');
  assert.equal(validateDirectorDob('32-01-1990'), 'Please enter a valid Date of Birth.');
  assert.equal(isValidDob('31-02-2000'), false);
  assert.equal(isValidDob('not-a-date'), false);
});

test('7. Leap year DOB handling', () => {
  // 29-Feb-2000 was a leap year -> 26 years old today -> valid
  assert.equal(validateDirectorDob('29-02-2000'), null);
  assert.equal(isValidDob('29-02-2000'), true);

  // 29-Feb-2001 is not a leap year -> invalid
  assert.equal(validateDirectorDob('29-02-2001'), 'Please enter a valid Date of Birth.');
  assert.equal(isValidDob('29-02-2001'), false);
});

test('8. formatDobInput masks numeric input to DD-MM-YYYY', () => {
  assert.equal(formatDobInput('15'), '15');
  assert.equal(formatDobInput('1508'), '15-08');
  assert.equal(formatDobInput('15081995'), '15-08-1995');
  assert.equal(formatDobInput('15-08-1995999'), '15-08-1995');
  assert.equal(formatDobInput('abc15xyz08'), '15-08');
});

test('9. directorSchema.validateDirector validates director DOB independently', () => {
  const dirValid = createTestDirector('dir-1', '15-08-1990');
  const resValid = directorSchema.validateDirector(dirValid, 0);
  assert.equal(resValid.valid, true);
  assert.equal(resValid.fieldErrors['dir_dir-1_dob'], undefined);

  const dirUnderage = createTestDirector('dir-2', '15-08-2015');
  const resUnderage = directorSchema.validateDirector(dirUnderage, 1);
  assert.equal(resUnderage.valid, false);
  assert.equal(
    resUnderage.fieldErrors['dir_dir-2_dob'],
    'You must be at least 18 years old to proceed.'
  );

  const dirEmpty = createTestDirector('dir-3', '');
  const resEmpty = directorSchema.validateDirector(dirEmpty, 2);
  assert.equal(resEmpty.valid, false);
  assert.equal(
    resEmpty.fieldErrors['dir_dir-3_dob'],
    'Please enter your Date of Birth.'
  );
});

test('10. OPC Nominee DOB 18+ validation', () => {
  const validNominee = {
    name: 'Pooja Malhotra',
    pan: 'BCDPF2345G',
    dob: '15-08-1992',
    relationship: 'Spouse',
    email: 'pooja@example.com',
    phone: '9876543211',
  };

  const resValid = validateOpcNominee(validNominee);
  assert.equal(resValid.valid, true);
  assert.equal(resValid.fieldErrors.nominee_dob, undefined);

  const emptyDobNominee = { ...validNominee, dob: '' };
  const resEmpty = validateOpcNominee(emptyDobNominee);
  assert.equal(resEmpty.valid, false);
  assert.equal(resEmpty.fieldErrors.nominee_dob, 'Please enter your Date of Birth.');

  const underageNominee = { ...validNominee, dob: '15-08-2015' };
  const resUnderage = validateOpcNominee(underageNominee);
  assert.equal(resUnderage.valid, false);
  assert.equal(
    resUnderage.fieldErrors.nominee_dob,
    'You must be at least 18 years old to proceed.'
  );

  const futureNominee = { ...validNominee, dob: '15-08-2035' };
  const resFuture = validateOpcNominee(futureNominee);
  assert.equal(resFuture.valid, false);
  assert.equal(
    resFuture.fieldErrors.nominee_dob,
    'Date of Birth cannot be in the future.'
  );
});

test('11. Navigation guard blocks Continue when director DOB is invalid or underage', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [
    createTestDirector('dir-1', '15-08-1990'),
    createTestDirector('dir-2', '15-08-2015'), // Underage
  ];

  const result = validatePromotersNavigationGuard({ draft });
  assert.equal(result.canNavigate, false);
  assert.equal(result.firstInvalidDirectorId, 'dir-2');
  assert.equal(
    result.fieldErrors['dir_dir-2_dob'],
    'You must be at least 18 years old to proceed.'
  );
});

test('12. Navigation guard allows Continue when all directors have valid 18+ DOB', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [
    createTestDirector('dir-1', '15-08-1990'),
    createTestDirector('dir-2', '20-10-1995'),
  ];

  const result = validatePromotersNavigationGuard({ draft });
  assert.equal(result.canNavigate, true);
  assert.equal(result.firstInvalidDirectorId, null);
  assert.deepEqual(result.fieldErrors, {});
});
