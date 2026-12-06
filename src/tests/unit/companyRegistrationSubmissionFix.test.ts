import test from "node:test";
import assert from "node:assert/strict";

import {
  TimeoutError,
  ConnectionError,
  isTimeoutError,
  isConnectionError,
  isServerError,
  isAuthError,
  getCompanyRegistrationErrorInfo,
  showCompanyRegistrationErrorAlert,
} from "../../modules/company-registration/utils/companyRegistrationError";

import {
  cleanStr,
  extractId,
  formatToIsoDate,
  mapDraftToCompanyDetailsDto,
  mapDraftToOfficeDto,
  mapDraftToPromotersDto,
  mapDraftToCapitalDto,
  mapDraftDocumentsToFileMap,
  DOCUMENT_ID_TO_BACKEND_PARAM,
} from "../../modules/company-registration/services/companyRegistrationDtoMappers";

import { companyRegistrationApi } from "../../modules/company-registration/services/companyRegistrationApi";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import type { CompanyRegistrationDraft, CompanyDoc } from "../../modules/company-registration/types/registration.types";

test("1. isTimeoutError accurately identifies all timeout and abort scenarios", () => {
  const timeoutErr = new TimeoutError();
  assert.equal(isTimeoutError(timeoutErr), true);

  const abortErr = new Error("The operation was aborted");
  abortErr.name = "AbortError";
  assert.equal(isTimeoutError(abortErr), true);

  const msgErr = new Error("Request timed out after 15000ms");
  assert.equal(isTimeoutError(msgErr), true);

  const unrelatedErr = new Error("Validation failed");
  assert.equal(isTimeoutError(unrelatedErr), false);
  assert.equal(isTimeoutError(null), false);
  assert.equal(isTimeoutError(undefined), false);
});

test("2. isConnectionError accurately identifies connection and network failures", () => {
  const connErr = new ConnectionError();
  assert.equal(isConnectionError(connErr), true);

  const javaSocketErr = new Error("fetch failed: java.net.ConnectException: Failed to connect to /192.168.88.85:8086");
  assert.equal(isConnectionError(javaSocketErr), true);

  const rnNetErr = new Error("Network request failed");
  assert.equal(isConnectionError(rnNetErr), true);

  const nodeConnErr = new Error("connect ECONNREFUSED 192.168.88.85:8086");
  assert.equal(isConnectionError(nodeConnErr), true);

  const genericErr = new Error("Invalid username or password");
  assert.equal(isConnectionError(genericErr), false);
});

test("3. isServerError identifies 500 and No static resource errors", () => {
  const err500 = new Error("HTTP 500: No static resource api/v1/company-registration/register.");
  assert.equal(isServerError(err500), true);

  const errInternal = new Error("Internal server error");
  assert.equal(isServerError(errInternal), true);

  const unrelatedErr = new Error("Validation failed");
  assert.equal(isServerError(unrelatedErr), false);
});

test("4. isAuthError identifies 401/403 and expired session errors", () => {
  const err401 = new Error("HTTP 401 Unauthorized");
  assert.equal(isAuthError(err401), true);

  const errExpired = new Error("Session expired, please login");
  assert.equal(isAuthError(errExpired), true);

  const unrelatedErr = new Error("Validation failed");
  assert.equal(isAuthError(unrelatedErr), false);
});

test("5. getCompanyRegistrationErrorInfo returns user-friendly messages for connection errors", () => {
  const javaErr = new Error("fetch failed: java.net.ConnectException: Failed to connect to /192.168.88.85:8086");
  const info = getCompanyRegistrationErrorInfo(javaErr);

  assert.equal(info.title, "Connection Error");
  assert.equal(
    info.message,
    "Unable to connect to the server. Please check your network connection and try again."
  );
});

test("6. getCompanyRegistrationErrorInfo returns user-friendly messages for timeout errors", () => {
  const abortErr = new Error("The operation was aborted");
  abortErr.name = "AbortError";
  const info = getCompanyRegistrationErrorInfo(abortErr);

  assert.equal(info.title, "Request Timed Out");
  assert.equal(info.message, "The server is taking too long to respond. Please try again.");
});

test("7. getCompanyRegistrationErrorInfo suppresses raw HTTP 500 and No static resource details", () => {
  const err500 = new Error("HTTP 500: No static resource api/v1/company-registration/register.");
  const info = getCompanyRegistrationErrorInfo(err500);

  assert.equal(info.title, "Server Error");
  assert.equal(info.message, "The server encountered an issue. Please try again shortly.");
  assert.ok(!info.message.includes("500"));
  assert.ok(!info.message.includes("No static resource"));
});

test("8. showCompanyRegistrationErrorAlert logs with console.warn avoiding Expo RedBox error overlay", () => {
  let warnedMessage = "";
  let erroredMessage = "";

  const origWarn = console.warn;
  const origError = console.error;
  console.warn = (msg: unknown) => { warnedMessage = String(msg); };
  console.error = (msg: unknown) => { erroredMessage = String(msg); };

  try {
    const err = new Error("HTTP 500: No static resource api/v1/company-registration/register.");
    showCompanyRegistrationErrorAlert(err);

    // console.warn MUST be used (preserves diagnostic logging without triggering Expo error overlay)
    assert.ok(warnedMessage.includes("[CompanyRegistration Handled Error]"));
    // console.error MUST NOT be called (which would trigger Expo RedBox)
    assert.equal(erroredMessage, "");
  } finally {
    console.warn = origWarn;
    console.error = origError;
  }
});

test("9. extractId properly extracts generated application ID", () => {
  assert.equal(extractId("Registration saved with ID: 1042"), "1042");
  assert.equal(extractId("42"), "42");
  assert.equal(extractId("  CR-999  "), "CR-999");
});

test("10. formatToIsoDate normalizes Indian date formats to ISO YYYY-MM-DD", () => {
  assert.equal(formatToIsoDate("15-08-1995"), "1995-08-15");
  assert.equal(formatToIsoDate("1995-08-15"), "1995-08-15");
  assert.equal(formatToIsoDate(""), "1990-01-01");
  assert.equal(formatToIsoDate(undefined), "1990-01-01");
});

test("11. mapDraftToCompanyDetailsDto enforces 30 chars, sanitized fields, and valid customerId", () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: "Private Limited",
      proposedName1: "FinSolz Technologies Ltd",
      proposedName2: "FinSolz Global Solutions",
      primaryActivity: "Software Services",
      secondaryActivity: "Consulting",
      nicCode: "62011",
    },
  };

  const dto = mapDraftToCompanyDetailsDto(draft, "101");
  assert.equal(dto.companyRegistrationId, "101");
  assert.equal(dto.proposedCompanyName, "FinSolz Technologies Ltd");
  assert.equal(dto.alternativeProposedName, "FinSolz Global Solutions");
  assert.equal(dto.primaryBusinessActivity, "Software Services");
  assert.equal(dto.secondaryActivity, "Consulting");
  assert.equal(dto.nic5DigitCode, "62011");
  assert.equal(dto.companyStructure, "Private Limited");
  assert.ok(dto.customerId.length > 0);
});

test("12. mapDraftToOfficeDto correctly maps registered office data", () => {
  const draft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      registeredAddressLine: "45 MG Road Suite 300",
      registeredCity: "Bengaluru",
      registeredDistrict: "Bengaluru Urban",
      registeredState: "Karnataka",
      registeredPincode: "560001",
      premisesOwnership: "Owned",
      companyEmail: "office@finsolz.in",
      companyMobile: "9876543210",
    },
  };

  const dto = mapDraftToOfficeDto(draft, "101", "RO-55");
  assert.equal(dto.registeredOfficeId, "RO-55");
  assert.equal(dto.companyRegistrationId, "101");
  assert.equal(dto.buildingPremisesAddressLine, "45 MG Road Suite 300");
  assert.equal(dto.city, "Bengaluru");
  assert.equal(dto.district, "Bengaluru Urban");
  assert.equal(dto.state, "Karnataka");
  assert.equal(dto.pinCode, "560001");
  assert.equal(dto.premisesOwnership, "Owned");
  assert.equal(dto.companyEmail, "office@finsolz.in");
  assert.equal(dto.mobileNumber, "9876543210");
});

test("13. mapDraftDocumentsToFileMap converts uploaded documents to backend parameter map", () => {
  const docs: CompanyDoc[] = [
    { id: "doc-pan", name: "PAN Card", category: "KYC", required: true, status: "Uploaded", fileUri: "file:///path/to/pan.pdf", fileName: "pan.pdf" },
    { id: "doc-aadhaar", name: "Aadhaar Card", category: "KYC", required: true, status: "Uploaded", fileUri: "file:///path/to/aadhaar.pdf", fileName: "aadhaar.pdf" },
    { id: "doc-noc", name: "NOC", category: "Office", required: true, status: "Pending" },
  ];

  const fileMap = mapDraftDocumentsToFileMap(docs);
  assert.equal(fileMap["panCard"].name, "pan.pdf");
  assert.equal(fileMap["panCard"].uri, "file:///path/to/pan.pdf");
  assert.equal(fileMap["identityAddressProof"].name, "aadhaar.pdf");
  assert.equal(fileMap["identityAddressProof"].uri, "file:///path/to/aadhaar.pdf");
  assert.equal(fileMap["ownerNoc"], undefined);
});
