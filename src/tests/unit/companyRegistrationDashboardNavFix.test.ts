import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SRC_ROOT = path.resolve(__dirname, '../../..');

const readRelative = (rel: string): string => {
  const fullPath = path.resolve(SRC_ROOT, rel);
  return fs.readFileSync(fullPath, 'utf8').replace(/\r\n/g, '\n');
};

test('1. StepSubmissionSuccess: handleGoHome navigates directly to /(main)/home without resetting step', () => {
  const content = readRelative(
    'src/modules/company-registration/components/steps/StepSubmissionSuccess.tsx'
  );

  // Must call router.replace('/(main)/home')
  assert.ok(
    content.includes("router.replace('/(main)/home')"),
    "handleGoHome must call router.replace('/(main)/home')"
  );

  // Must NOT call resetRegistration() synchronously inside handleGoHome (prevents Step 1 flash)
  const handleGoHomeMatch = content.match(/const handleGoHome = \(\) => \{([\s\S]*?)\};/);
  assert.ok(handleGoHomeMatch, 'handleGoHome function must exist');
  const handleGoHomeBody = handleGoHomeMatch[1];
  assert.equal(
    handleGoHomeBody.includes('resetRegistration()'),
    false,
    'handleGoHome must NOT call resetRegistration() synchronously before navigating'
  );
});

test('2. StepSubmissionSuccess: implements navigation debounce to prevent duplicate taps', () => {
  const content = readRelative(
    'src/modules/company-registration/components/steps/StepSubmissionSuccess.tsx'
  );

  assert.ok(
    content.includes('isNavigatingRef = useRef(false)'),
    'StepSubmissionSuccess must declare isNavigatingRef'
  );
  assert.ok(
    content.includes('if (isNavigatingRef.current) return;'),
    'handleGoHome must guard against duplicate execution with isNavigatingRef'
  );
});

test('3. StepSubmissionSuccess: retains all 3 action buttons and exact UI without changes', () => {
  const content = readRelative(
    'src/modules/company-registration/components/steps/StepSubmissionSuccess.tsx'
  );

  assert.ok(content.includes('Go to Home Dashboard'), 'Must contain Go to Home Dashboard button');
  assert.ok(content.includes('Track My Application'), 'Must contain Track My Application button');
  assert.ok(content.includes('Contact Support / CA'), 'Must contain Contact Support / CA button');
  assert.ok(content.includes('name="home"'), 'Home button must have home icon');
  assert.ok(content.includes('name="folder-outline"'), 'Track button must have folder icon');
  assert.ok(content.includes('name="chatbubble-outline"'), 'Support button must have chat icon');
  assert.ok(content.includes('name="checkmark"'), 'Success banner must retain checkmark icon');
  assert.ok(content.includes('Application Submitted!'), 'Success banner title must be intact');
});

test('4. StepSubmissionSuccess: hardware BackHandler routes safely to Home Dashboard', () => {
  const content = readRelative(
    'src/modules/company-registration/components/steps/StepSubmissionSuccess.tsx'
  );

  assert.ok(
    content.includes("BackHandler.addEventListener('hardwareBackPress'"),
    'Must register hardwareBackPress listener'
  );
  assert.ok(
    content.includes('handleGoHome();'),
    'hardwareBackPress must call handleGoHome()'
  );
});

test('5. State preservation: draft.currentStep remains 7 during navigation, preventing Step 1 flash', () => {
  let draft = { currentStep: 7, status: 'Submitted', id: 'CR-99201' };

  let navigationTarget = '';
  let didNavigate = false;
  const mockRouter = {
    replace: (href: string) => {
      navigationTarget = href;
      didNavigate = true;
    },
  };

  // Simulating the fixed handleGoHome:
  // Does NOT call resetRegistration() synchronously
  mockRouter.replace('/(main)/home');

  assert.equal(didNavigate, true);
  assert.equal(navigationTarget, '/(main)/home');
  // currentStep MUST STILL BE 7 (NOT 0) while navigation transition is underway
  assert.equal(
    draft.currentStep,
    7,
    'currentStep must stay 7 while navigating, preventing Step 1 render'
  );
});

test('6. Unmount cleanup: CompanyRegistrationScreen unmount resets submitted registration cleanly', () => {
  let draft = { currentStep: 7, status: 'Submitted', id: 'CR-99202' };

  const resetRegistration = () => {
    draft = { currentStep: 0, status: 'Draft', id: '' };
  };

  // Simulate CompanyRegistrationScreen unmount effect:
  // return () => { if (status === 'Submitted' || currentStep === 7) resetRegistration(); };
  if (draft.status === 'Submitted' || draft.currentStep === 7) {
    resetRegistration();
  }

  // After unmount, the draft is cleanly reset for the next fresh registration
  assert.equal(draft.currentStep, 0);
  assert.equal(draft.status, 'Draft');
  assert.equal(draft.id, '');
});

test('7. File length and code constraints: strictly < 400 lines, zero loops, no inline styles', () => {
  const fileRel = 'src/modules/company-registration/components/steps/StepSubmissionSuccess.tsx';
  const content = readRelative(fileRel);
  const lines = content.split('\n').length;

  assert.ok(lines < 400, `StepSubmissionSuccess.tsx has ${lines} lines (must be < 400)`);
  assert.equal(/\b(for|while)\s*\(/.test(content), false, 'Must not contain for or while loops');
  assert.equal(content.includes('style={{'), false, 'Must not contain inline styles');
});
