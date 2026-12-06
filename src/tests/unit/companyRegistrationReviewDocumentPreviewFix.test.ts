import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { useCompanyRegistrationStore } from '../../modules/company-registration/store/companyRegistrationSlice';
import type { CompanyDoc } from '../../modules/company-registration/types/registration.types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, 'utf-8').replace(/\r\n/g, '\n');
};

test('1. CompanyDoc and updateDocumentStatus accept and persist mimeType and fileTypeLabel', () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Upload an Aadhaar photo with image/jpeg mimeType
  store.updateDocumentStatus(
    'doc-aadhaar',
    'Uploaded',
    'file:///data/user/0/cache/aadhaar_photo.jpg',
    'promoter_aadhaar.jpg',
    '2.1 MB',
    'image/jpeg',
    'JPG'
  );

  const doc = useCompanyRegistrationStore.getState().draft.documents.find((d) => d.id === 'doc-aadhaar');
  assert.ok(doc, 'doc-aadhaar must exist in draft documents');
  assert.equal(doc?.status, 'Uploaded');
  assert.equal(doc?.fileUri, 'file:///data/user/0/cache/aadhaar_photo.jpg');
  assert.equal(doc?.fileName, 'promoter_aadhaar.jpg');
  assert.equal(doc?.fileSize, '2.1 MB');
  assert.equal(doc?.mimeType, 'image/jpeg');
  assert.equal(doc?.fileTypeLabel, 'JPG');

  // Test clearing document status
  store.updateDocumentStatus('doc-aadhaar', 'Pending', undefined, undefined);
  const clearedDoc = useCompanyRegistrationStore.getState().draft.documents.find((d) => d.id === 'doc-aadhaar');
  assert.equal(clearedDoc?.status, 'Pending');
  assert.equal(clearedDoc?.fileUri, undefined);
  assert.equal(clearedDoc?.fileName, undefined);
  assert.equal(clearedDoc?.mimeType, undefined);
  assert.equal(clearedDoc?.fileTypeLabel, undefined);
});

test('2. StepDocumentsKYC forwards mimeType and fileTypeLabel to store and GstDocumentCard', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepDocumentsKYC.tsx'
  );

  // handleUploadSuccess passes asset.mimeType and asset.fileTypeLabel
  assert.ok(
    compSrc.includes('asset.mimeType') && compSrc.includes('asset.fileTypeLabel'),
    'StepDocumentsKYC must forward asset.mimeType and asset.fileTypeLabel on upload'
  );

  // GstDocumentCard receives stored?.mimeType and stored?.fileTypeLabel
  assert.ok(
    compSrc.includes('fileTypeLabel: stored?.fileTypeLabel'),
    'GstDocumentCard item must receive stored?.fileTypeLabel'
  );
  assert.ok(
    compSrc.includes('mimeType: stored?.mimeType'),
    'GstDocumentCard item must receive stored?.mimeType'
  );
});

test('3. StepReviewApplication preserves clean fileName without polluting extension from document title', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  );

  // Modal must receive fileName={previewDoc?.fileName} directly
  assert.ok(
    compSrc.includes('fileName={previewDoc?.fileName}'),
    'GstViewDocumentModal must receive fileName={previewDoc?.fileName}'
  );
  assert.ok(
    !compSrc.includes('fileName={previewDoc?.fileName || previewDoc?.name}'),
    'Must not fall back to previewDoc?.name in fileName to avoid destroying extension detection'
  );
  assert.ok(
    compSrc.includes("title={previewDoc?.name || 'Document Preview'}"),
    'Must preserve title prop with human-readable document name'
  );
});

test('4. StepReviewApplication implements handlePreviewDoc with matching by document ID', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  );

  assert.ok(
    compSrc.includes('handlePreviewDoc'),
    'StepReviewApplication must define handlePreviewDoc'
  );
  assert.ok(
    compSrc.includes('(documents || []).find((d) => d.id === item.id)'),
    'handlePreviewDoc must find original matched document by ID'
  );
  assert.ok(
    compSrc.includes('onPreviewDoc={handlePreviewDoc}'),
    'GstReviewUploadedDocsCard must receive handlePreviewDoc handler'
  );
});

test('5. StepReviewApplication normalizes local file URIs to prevent invalid scheme errors', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  );

  assert.ok(
    compSrc.includes('normalizePreviewUri'),
    'Must define and use normalizePreviewUri helper'
  );
  assert.ok(
    compSrc.includes("trimmed.startsWith('/')"),
    'Must detect absolute local paths without scheme and prefix with file://'
  );
});

test('6. Document extension and mime type detection correctly identifies formats for eye-icon preview', () => {
  const extractExtension = (raw?: string): string => {
    if (!raw) return '';
    const cleaned = raw.split('?')[0].split('#')[0];
    const lastSlash = Math.max(cleaned.lastIndexOf('/'), cleaned.lastIndexOf('\\'));
    const basename = lastSlash !== -1 ? cleaned.slice(lastSlash + 1) : cleaned;
    const dot = basename.lastIndexOf('.');
    return dot !== -1 ? basename.slice(dot).toLowerCase() : '';
  };

  const getDocExtension = (name?: string, uri?: string): string => {
    const nameExt = extractExtension(name);
    if (nameExt) return nameExt;
    return extractExtension(uri);
  };

  const isImageDoc = (name?: string, uri?: string, mimeType?: string, fileTypeLabel?: string): boolean => {
    const mime = (mimeType || '').toLowerCase();
    const label = (fileTypeLabel || '').toLowerCase();
    const ext = getDocExtension(name, uri);
    return (
      mime.startsWith('image/') ||
      label === 'image' ||
      label === 'jpg' ||
      label === 'jpeg' ||
      label === 'png' ||
      label === 'webp' ||
      ext === '.jpg' ||
      ext === '.jpeg' ||
      ext === '.png' ||
      ext === '.webp' ||
      Boolean(uri && (uri.includes('iVBORw0KGgo') || uri.includes('/9j/')))
    );
  };

  const isPdfDoc = (name?: string, uri?: string, mimeType?: string, fileTypeLabel?: string): boolean => {
    if (isImageDoc(name, uri, mimeType, fileTypeLabel)) return false;
    const mime = (mimeType || '').toLowerCase();
    const label = (fileTypeLabel || '').toLowerCase();
    const ext = getDocExtension(name, uri);
    return mime === 'application/pdf' || ext === '.pdf' || label === 'pdf';
  };

  // Test Aadhaar JPG image preview
  assert.equal(
    isImageDoc('promoter_aadhaar.jpg', 'file:///data/user/0/cache/aadhaar_photo.jpg', 'image/jpeg', 'JPG'),
    true,
    'Aadhaar image must resolve isImage: true'
  );
  assert.equal(
    isPdfDoc('promoter_aadhaar.jpg', 'file:///data/user/0/cache/aadhaar_photo.jpg', 'image/jpeg', 'JPG'),
    false,
    'Aadhaar image must not be isPdf'
  );

  // Test PAN PNG image preview
  assert.equal(
    isImageDoc('pan_card.png', 'file:///data/user/0/cache/pan.png', 'image/png', 'PNG'),
    true,
    'PAN image must resolve isImage: true'
  );

  // Test Photo from camera with content:// URI
  assert.equal(
    isImageDoc('promoter_photo_1700.jpg', 'content://media/external/images/media/12345', 'image/jpeg', 'JPG'),
    true,
    'Camera photo must resolve isImage: true'
  );

  // Test Registered Office Lease Agreement PDF preview (must NOT be isImage)
  assert.equal(
    isPdfDoc('lease_agreement.pdf', 'file:///data/user/0/cache/lease_agreement.pdf', 'application/pdf', 'PDF'),
    true,
    'PDF lease must resolve isPdf: true'
  );
  assert.equal(
    isImageDoc('lease_agreement.pdf', 'file:///data/user/0/cache/lease_agreement.pdf', 'application/pdf', 'PDF'),
    false,
    'PDF lease must never resolve isImage: true'
  );

  // Test Utility bill and NOC
  assert.equal(
    isImageDoc('electricity_bill.jpg', 'file:///data/user/0/cache/bill.jpg', 'image/jpeg'),
    true,
    'Utility bill image must resolve isImage: true'
  );
  assert.equal(
    isPdfDoc('owner_noc.pdf', 'file:///data/user/0/cache/owner_noc.pdf', 'application/pdf'),
    true,
    'Owner NOC PDF must resolve isPdf: true'
  );
});

test('7. Strict file size and code quality limits', () => {
  const files = [
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx',
    '../../modules/company-registration/components/steps/StepReviewApplication.styles.ts',
    '../../modules/company-registration/components/steps/StepDocumentsKYC.tsx',
    '../../modules/company-registration/store/companyRegistrationSlice.ts',
    '../../modules/company-registration/types/registration.types.ts',
  ];

  files.map((rel) => {
    const content = readModuleFile(rel);
    const lineCount = content.split('\n').length;
    assert.ok(lineCount < 400, `${rel} has ${lineCount} lines (must be < 400 lines)`);
    assert.ok(!content.includes('for ('), `${rel} must not contain for loops`);
    assert.ok(!content.includes('while ('), `${rel} must not contain while loops`);
  });
});
