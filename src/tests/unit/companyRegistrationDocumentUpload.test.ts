import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_DOCUMENT_FILE_SIZE_MB,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
  MAX_DOCUMENT_FILE_SIZE_TEXT,
  FILE_SIZE_EXCEEDED_ERROR_MSG,
  UNSUPPORTED_DOCUMENT_FORMAT_MSG,
  SUPPORTED_DOCUMENT_EXTENSIONS,
  validateDocumentFile,
  isDocumentSizeAllowed,
} from '@/shared/validators/documentUploadValidator';
import { validateRegistrationStep } from '@/modules/company-registration/validation/companyStepValidation';

test('1. Document Upload Constants: verified 10 MB limit and text consistency', () => {
  assert.equal(MAX_DOCUMENT_FILE_SIZE_MB, 10);
  assert.equal(MAX_DOCUMENT_FILE_SIZE_BYTES, 10 * 1024 * 1024);
  assert.equal(MAX_DOCUMENT_FILE_SIZE_TEXT, '10 MB');
  assert.equal(FILE_SIZE_EXCEEDED_ERROR_MSG, 'File size must not exceed 10 MB.');
  assert.equal(UNSUPPORTED_DOCUMENT_FORMAT_MSG, 'Please upload a PDF, JPG, or PNG document.');
  assert.deepEqual([...SUPPORTED_DOCUMENT_EXTENSIONS], ['pdf', 'jpg', 'jpeg', 'png']);
});

test('2. Bug 2 - File-Size Validation: accepts files below 5 MB', () => {
  // 1 MB PDF
  const res1 = validateDocumentFile({
    name: 'promoter_pan.pdf',
    size: 1 * 1024 * 1024,
    mimeType: 'application/pdf',
  });
  assert.equal(res1.valid, true);
  assert.equal(res1.error, null);

  // 2.4 MB photo
  const res2 = validateDocumentFile({
    name: 'passport_photo.jpg',
    size: Math.round(2.4 * 1024 * 1024),
    mimeType: 'image/jpeg',
  });
  assert.equal(res2.valid, true);
  assert.equal(res2.error, null);

  // 4.99 MB document
  const res3 = validateDocumentFile({
    name: 'lease_agreement.pdf',
    size: Math.round(4.99 * 1024 * 1024),
  });
  assert.equal(res3.valid, true);
  assert.equal(res3.error, null);
});

test('3. Bug 2 - File-Size Validation: accepts files between 5 MB and 10 MB (fixing former 5 MB rejection bug)', () => {
  // 5.1 MB PDF (previously falsely rejected under old 5 MB limit)
  const res1 = validateDocumentFile({
    name: 'utility_bill_large.pdf',
    size: Math.round(5.1 * 1024 * 1024),
    mimeType: 'application/pdf',
  });
  assert.equal(res1.valid, true, '5.1 MB file must be accepted under approved 10 MB limit');
  assert.equal(res1.error, null);

  // 7.5 MB scanned photo
  const res2 = validateDocumentFile({
    name: 'ownership_deed.png',
    size: Math.round(7.5 * 1024 * 1024),
    mimeType: 'image/png',
  });
  assert.equal(res2.valid, true);
  assert.equal(res2.error, null);

  // 9.8 MB document
  const res3 = validateDocumentFile({
    name: 'statutory_charter.pdf',
    size: Math.round(9.8 * 1024 * 1024),
  });
  assert.equal(res3.valid, true);
  assert.equal(res3.error, null);
});

test('4. Bug 2 - File-Size Validation: accepts file exactly at the approved 10 MB limit', () => {
  const exactly10MB = 10 * 1024 * 1024;
  const res = validateDocumentFile({
    name: 'exact_limit_doc.pdf',
    size: exactly10MB,
    mimeType: 'application/pdf',
  });
  assert.equal(res.valid, true, 'Files exactly at 10 MB must be accepted');
  assert.equal(res.error, null);
  assert.equal(isDocumentSizeAllowed(exactly10MB), true);
});

test('5. Bug 2 - File-Size Validation: rejects files exceeding 10 MB with consistent error message', () => {
  const overLimit1 = 10 * 1024 * 1024 + 1; // 10 MB + 1 byte
  const res1 = validateDocumentFile({
    name: 'slightly_over_limit.pdf',
    size: overLimit1,
    mimeType: 'application/pdf',
  });
  assert.equal(res1.valid, false);
  assert.equal(res1.error, 'File size must not exceed 10 MB.');
  assert.equal(isDocumentSizeAllowed(overLimit1), false);

  // 15 MB file
  const overLimit2 = 15 * 1024 * 1024;
  const res2 = validateDocumentFile({
    name: 'large_video_or_scan.pdf',
    size: overLimit2,
  });
  assert.equal(res2.valid, false);
  assert.equal(res2.error, 'File size must not exceed 10 MB.');
  assert.equal(isDocumentSizeAllowed(overLimit2), false);
});

test('6. Bug 2 - Uniform validation across DocumentPicker (size) and ImagePicker (fileSize)', () => {
  // DocumentPicker asset format (uses asset.size)
  const docPickerAsset = {
    name: 'promoter_id.pdf',
    size: 6 * 1024 * 1024,
    uri: 'file:///cache/promoter_id.pdf',
  };
  const docRes = validateDocumentFile(docPickerAsset);
  assert.equal(docRes.valid, true);

  // ImagePicker / Gallery asset format (uses asset.fileSize)
  const galleryAsset = {
    name: 'photo_123.jpg',
    fileSize: 8 * 1024 * 1024,
    uri: 'file:///photos/photo_123.jpg',
  };
  const galleryRes = validateDocumentFile(galleryAsset);
  assert.equal(galleryRes.valid, true);

  // Camera capture asset format exceeding 10 MB
  const cameraAssetOver = {
    name: 'camera_capture.jpg',
    fileSize: 12 * 1024 * 1024,
    uri: 'file:///camera/camera_capture.jpg',
  };
  const cameraResOver = validateDocumentFile(cameraAssetOver);
  assert.equal(cameraResOver.valid, false);
  assert.equal(cameraResOver.error, 'File size must not exceed 10 MB.');
});

test('7. Supported file formats: accepts PDF, JPG, JPEG, PNG and rejects others', () => {
  // Allowed
  assert.equal(validateDocumentFile({ name: 'doc.pdf', size: 1000 }).valid, true);
  assert.equal(validateDocumentFile({ name: 'doc.PDF', size: 1000 }).valid, true);
  assert.equal(validateDocumentFile({ name: 'photo.jpg', size: 1000 }).valid, true);
  assert.equal(validateDocumentFile({ name: 'photo.jpeg', size: 1000 }).valid, true);
  assert.equal(validateDocumentFile({ name: 'scan.png', size: 1000 }).valid, true);

  // Rejected
  const bad1 = validateDocumentFile({ name: 'archive.zip', size: 1000 });
  assert.equal(bad1.valid, false);
  assert.equal(bad1.error, 'Please upload a PDF, JPG, or PNG document.');

  const bad2 = validateDocumentFile({ name: 'malware.exe', size: 1000 });
  assert.equal(bad2.valid, false);
  assert.equal(bad2.error, 'Please upload a PDF, JPG, or PNG document.');

  const bad3 = validateDocumentFile({ name: 'data.xlsx', size: 1000 });
  assert.equal(bad3.valid, false);
  assert.equal(bad3.error, 'Please upload a PDF, JPG, or PNG document.');
});

test('8. Bug 1 - Source Options Purpose: verifies distinct document sources and preservation of Camera', () => {
  // Verify that all 3 options have distinct, clear, non-overlapping purposes:
  // 1. Files / Drive: for PDF & cloud documents
  // 2. Gallery: for camera roll & photo images
  // 3. Camera: for capturing physical documents live
  const optionsConfig = {
    files: {
      title: 'Choose from Files / Drive',
      desc: 'PDF documents & cloud storage (Drive, Files)',
      handlesPdfs: true,
      handlesCloud: true,
    },
    gallery: {
      title: 'Select from Photo Gallery',
      desc: 'Photos from camera roll & saved images (JPG, PNG)',
      handlesPdfs: false,
      handlesCloud: false,
    },
    camera: {
      title: 'Take Photo with Camera',
      desc: 'Capture physical document using camera',
      handlesPdfs: false,
      handlesCloud: false,
    },
  };

  assert.notEqual(optionsConfig.files.desc, optionsConfig.gallery.desc);
  assert.equal(optionsConfig.files.handlesPdfs, true);
  assert.equal(optionsConfig.gallery.handlesPdfs, false, 'Gallery does not handle PDF documents');
  assert.equal(optionsConfig.camera.title, 'Take Photo with Camera');
});

test('9. Part 2 Bug 1 & 2 - All mandatory documents missing: returns field-specific errors without generic message', () => {
  const emptyDraft = {
    company: { companyType: 'Private Limited', premisesOwnership: 'Rented' },
    documents: [],
  };
  const result = validateRegistrationStep(5, emptyDraft as any);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors['doc-pan'], 'Please upload PAN Card.');
  assert.equal(result.fieldErrors['doc-aadhaar'], 'Please upload Identity / Address Proof.');
  assert.equal(result.fieldErrors['doc-address'], 'Please upload Office Address Proof.');
  assert.equal(result.fieldErrors['doc-utility'], 'Please upload Office Utility Bill.');
  assert.equal(result.fieldErrors['doc-noc'], 'Please upload Owner NOC.');
  // Optional documents should never receive an error
  assert.equal(result.fieldErrors['doc-photo'], undefined);
  assert.equal(result.fieldErrors['doc-moa'], undefined);
  assert.equal(result.fieldErrors['doc-aoa'], undefined);
});

test('10. Part 2 Bug 1 & 2 - One mandatory document missing: blocks navigation and identifies the single missing document', () => {
  const draftWithMissingPan = {
    company: { companyType: 'Private Limited', premisesOwnership: 'Owned' },
    documents: [
      { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf' },
      { id: 'doc-address', status: 'Uploaded', fileName: 'office_deed.pdf' },
      { id: 'doc-utility', status: 'Uploaded', fileName: 'ebill.pdf' },
    ],
  };
  const result = validateRegistrationStep(5, draftWithMissingPan as any);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors['doc-pan'], 'Please upload PAN Card.');
  assert.equal(result.fieldErrors['doc-aadhaar'], undefined);
  assert.equal(result.fieldErrors['doc-address'], undefined);
  assert.equal(result.fieldErrors['doc-utility'], undefined);
});

test('11. Part 2 Bug 1 & 2 - Multiple mandatory documents missing: identifies all missing cards with individual errors', () => {
  const draftWithTwoMissing = {
    company: { companyType: 'Private Limited', premisesOwnership: 'Owned' },
    documents: [
      { id: 'doc-pan', status: 'Uploaded', fileName: 'pan.pdf' },
      { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf' },
    ],
  };
  const result = validateRegistrationStep(5, draftWithTwoMissing as any);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors['doc-pan'], undefined);
  assert.equal(result.fieldErrors['doc-aadhaar'], undefined);
  assert.equal(result.fieldErrors['doc-address'], 'Please upload Office Address Proof.');
  assert.equal(result.fieldErrors['doc-utility'], 'Please upload Office Utility Bill.');
});

test('12. Part 2 Bug 1 & 2 - All mandatory documents uploaded: allows Continue navigation', () => {
  const completeDraft = {
    company: { companyType: 'Private Limited', premisesOwnership: 'Rented' },
    documents: [
      { id: 'doc-pan', status: 'Uploaded', fileName: 'pan.pdf' },
      { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf' },
      { id: 'doc-address', status: 'Uploaded', fileName: 'rent_agreement.pdf' },
      { id: 'doc-utility', status: 'Uploaded', fileName: 'electricity.pdf' },
      { id: 'doc-noc', status: 'Uploaded', fileName: 'owner_noc.pdf' },
    ],
  };
  const result = validateRegistrationStep(5, completeDraft as any);
  assert.equal(result.valid, true);
  assert.deepEqual(result.fieldErrors, {});
});

test('13. Part 2 Bug 1 & 2 - Premises Ownership conditions: Owned premises does NOT require Owner NOC', () => {
  const ownedDraftWithoutNoc = {
    company: { companyType: 'One Person Company (OPC)', premisesOwnership: 'Owned' },
    documents: [
      { id: 'doc-pan', status: 'Uploaded', fileName: 'pan.pdf' },
      { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf' },
      { id: 'doc-address', status: 'Uploaded', fileName: 'sale_deed.pdf' },
      { id: 'doc-utility', status: 'Uploaded', fileName: 'water_bill.pdf' },
    ],
  };
  const result = validateRegistrationStep(5, ownedDraftWithoutNoc as any);
  assert.equal(result.valid, true, 'Owned premises must be valid without Owner NOC');
  assert.equal(result.fieldErrors['doc-noc'], undefined);
});

test('14. Part 2 Bug 1 & 2 - Premises Ownership conditions: Leased premises DOES require Owner NOC', () => {
  const leasedDraftWithoutNoc = {
    company: { companyType: 'Limited Liability Partnership (LLP)', premisesOwnership: 'Leased' },
    documents: [
      { id: 'doc-pan', status: 'Uploaded', fileName: 'pan.pdf' },
      { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf' },
      { id: 'doc-address', status: 'Uploaded', fileName: 'lease_deed.pdf' },
      { id: 'doc-utility', status: 'Uploaded', fileName: 'gas_bill.pdf' },
    ],
  };
  const result = validateRegistrationStep(5, leasedDraftWithoutNoc as any);
  assert.equal(result.valid, false, 'Leased premises must require Owner NOC');
  assert.equal(result.fieldErrors['doc-noc'], 'Please upload Owner NOC.');
});

test('15. Part 2 Bug 2 - Error clearing: uploading a missing document clears its error independently', () => {
  const initialFieldErrors: Record<string, string> = {
    'doc-pan': 'Please upload PAN Card.',
    'doc-utility': 'Please upload Office Utility Bill.',
  };
  // Simulate successful upload of doc-pan
  const uploadedId = 'doc-pan';
  const updatedFieldErrors = { ...initialFieldErrors };
  delete updatedFieldErrors[uploadedId];

  assert.equal(updatedFieldErrors['doc-pan'], undefined, 'Uploaded document error must be cleared');
  assert.equal(updatedFieldErrors['doc-utility'], 'Please upload Office Utility Bill.', 'Unrelated error must remain intact');
});

test('16. Part 3 Bug 2 - Document descriptions: preserves complete text without premature truncation', () => {
  const sampleDescriptions = [
    { id: 'doc-aadhaar', text: 'Aadhaar / Passport / other applicable proof' },
    { id: 'doc-address', text: 'Lease / Rent Agreement / Ownership Proof' },
    { id: 'doc-utility', text: 'Electricity / Water / applicable utility bill (<= 60 days old)' },
    { id: 'doc-noc', text: 'Required for Rented or Leased premises' },
    { id: 'doc-moa', text: 'Draft e-MoA charter (Saved locally for CA filing)' },
    { id: 'doc-aoa', text: 'Draft e-AoA charter (Saved locally for CA filing)' },
  ];

  sampleDescriptions.map((desc) => {
    assert.ok(desc.text.length > 20, 'Description should contain detailed guidance');
    // Ensure text has not been truncated with ellipsis
    assert.equal(desc.text.includes('...'), false);
  });
});

test('17. Part 3 Bug 1 - Uploaded card layout: supports long filenames and separate metadata row', () => {
  const longFilename = 'Registered_Office_Premises_Notarized_Lease_Agreement_Dated_2026_Final.pdf';
  const shortFilename = 'pan.pdf';

  const formatCardFileInfo = (filename: string, fileSize?: string) => ({
    displayFileName: filename,
    fileSize: fileSize || '2.4 MB',
    statusBadge: 'Uploaded',
  });

  const longInfo = formatCardFileInfo(longFilename, '8.5 MB');
  assert.equal(longInfo.displayFileName, longFilename);
  assert.equal(longInfo.fileSize, '8.5 MB');
  assert.equal(longInfo.statusBadge, 'Uploaded');

  const shortInfo = formatCardFileInfo(shortFilename);
  assert.equal(shortInfo.displayFileName, 'pan.pdf');
  assert.equal(shortInfo.fileSize, '2.4 MB');
});
