import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, 'utf-8').replace(/\r\n/g, '\n');
};

test('1. StepCombinedDetails container matches Step 3 padding and background', () => {
  const step2Styles = readFile('../../modules/company-registration/components/steps/StepCombinedDetails.styles.ts');
  const step3Styles = readFile('../../modules/company-registration/components/steps/StepRegisteredOffice.styles.ts');

  assert.ok(step2Styles.includes("padding: 16"), 'Step 2 container must have padding: 16');
  assert.ok(step2Styles.includes("backgroundColor: '#F8FAFC'"), 'Step 2 container must have backgroundColor: #F8FAFC');
  assert.ok(!step2Styles.includes("sectionSpacing"), 'Step 2 must remove artificial sectionSpacing spacer');
});

test('2. StepCombinedDetails uses natural card margin without redundant spacers', () => {
  const step2Src = readFile('../../modules/company-registration/components/steps/StepCombinedDetails.tsx');

  assert.ok(!step2Src.includes('sectionSpacing'), 'Step 2 must not use sectionSpacing spacer views');
  assert.ok(step2Src.includes('<StepClassification />'), 'Must render StepClassification');
  assert.ok(step2Src.includes('<StepProposedNames />'), 'Must render StepProposedNames');
  assert.ok(step2Src.includes('<StepBusinessActivity />'), 'Must render StepBusinessActivity');
});

test('3. StepClassification options use full-width cards with consistent spacing and selection indicators', () => {
  const classSrc = readFile('../../modules/company-registration/components/steps/StepClassification.tsx');
  const classStyles = readFile('../../modules/company-registration/components/steps/StepClassification.styles.ts');

  // Verify list layout and selection indicators
  assert.ok(classSrc.includes('optionList'), 'StepClassification must use optionList container');
  assert.ok(classSrc.includes('checkmark-circle'), 'Selected option must include checkmark-circle indicator');
  assert.ok(classStyles.includes("borderColor: '#FF8A00'"), 'Selected chip must have #FF8A00 border');
  assert.ok(classStyles.includes("backgroundColor: '#FFF8F0'"), 'Selected chip must have #FFF8F0 background');

  // Verify infoCard matches Step 3 infoBoxContainer colors
  assert.ok(classStyles.includes("backgroundColor: '#F0F9FF'"), 'Info card must use #F0F9FF background');
  assert.ok(classStyles.includes("borderColor: '#BAE6FD'"), 'Info card must use #BAE6FD border');
  assert.ok(classStyles.includes("color: '#0369A1'"), 'Info text must use #0369A1 text');
});

test('4. StepProposedNames eliminates inline styles and matches Step 3 field styling', () => {
  const propSrc = readFile('../../modules/company-registration/components/steps/StepProposedNames.tsx');
  const propStyles = readFile('../../modules/company-registration/components/steps/StepProposedNames.styles.ts');

  // Check no inline styles
  assert.ok(!propSrc.includes('style={{'), 'StepProposedNames must not use inline style overrides');
  assert.ok(!propSrc.includes('marginTop: 14'), 'StepProposedNames must not have awkward marginTop: 14');

  // Check label & input parity with Step 3
  assert.ok(propStyles.includes("fontSize: 13"), 'Field label must be 13px');
  assert.ok(propStyles.includes("color: '#263238'"), 'Field label must be #263238');
  assert.ok(propStyles.includes("borderColor: '#E7EDF2'"), 'Input border must be #E7EDF2');
});

test('5. StepBusinessActivity matches Step 3 field and input styling', () => {
  const busStyles = readFile('../../modules/company-registration/components/steps/StepBusinessActivity.styles.ts');

  assert.ok(busStyles.includes("fontSize: 13"), 'Field label must be 13px');
  assert.ok(busStyles.includes("color: '#263238'"), 'Field label must be #263238');
  assert.ok(busStyles.includes("borderColor: '#E7EDF2'"), 'Input border must be #E7EDF2');
});

test('6. All Step 2 files are under 400 lines and contain no loops', () => {
  const files = [
    '../../modules/company-registration/components/steps/StepCombinedDetails.tsx',
    '../../modules/company-registration/components/steps/StepCombinedDetails.styles.ts',
    '../../modules/company-registration/components/steps/StepClassification.tsx',
    '../../modules/company-registration/components/steps/StepClassification.styles.ts',
    '../../modules/company-registration/components/steps/StepProposedNames.tsx',
    '../../modules/company-registration/components/steps/StepProposedNames.styles.ts',
    '../../modules/company-registration/components/steps/StepBusinessActivity.tsx',
    '../../modules/company-registration/components/steps/StepBusinessActivity.styles.ts',
  ];

  for (const rel of files) {
    const content = readFile(rel);
    const lines = content.split('\n').length;
    assert.ok(lines < 400, `${rel} has ${lines} lines, which exceeds 400`);
    assert.ok(!content.includes('for ('), `${rel} must not contain for loops`);
    assert.ok(!content.includes('while ('), `${rel} must not contain while loops`);
  }
});
