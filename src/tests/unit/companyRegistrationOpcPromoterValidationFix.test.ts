/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";
import { validatePromotersNavigationGuard } from "../../modules/company-registration/validation/directorGuard";
import { buildCompanyRegistrationPayload } from "../../modules/company-registration/services/companyRegistrationApi";
import { mapDraftToPromotersDto } from "../../modules/company-registration/services/companyRegistrationDtoMappers";
import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";
import type { DirectorInfo, OpcNomineeInfo } from "../../modules/company-registration/types/director.types";

const createValidDirector = (id = "dir-1"): DirectorInfo => ({
  id,
  name: "Arjun Verma",
  pan: "ABCPE1234F",
  dob: "15-08-1988",
  fatherName: "Ramesh Verma",
  gender: "Male",
  nationality: "Indian",
  occupation: "Professional",
  educationalQualification: "Graduate",
  designation: "Director",
  category: "General",
  email: "arjun@example.com",
  phone: "9876543210",
  isResidentInIndia: true,
  sameAsPermanentAddress: true,
  numberOfShares: 1000,
  amountSubscribed: 10000,
  sharesPercentage: 100,
});

const createValidNominee = (): OpcNomineeInfo => ({
  name: "Pooja Verma",
  pan: "BCDPF2345G",
  dob: "20-10-1992",
  relationship: "Spouse",
  email: "pooja@example.com",
  phone: "9876543211",
  aadhaar: "123456789012",
});

test("1. OPC: recognizes saved sole promoter and valid nominee without requiring a second promoter", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.directors = [createValidDirector("dir-1")];
  draft.opcNominee = createValidNominee();

  const guardResult = validatePromotersNavigationGuard({ draft });
  assert.equal(guardResult.canNavigate, true);
  assert.deepEqual(guardResult.fieldErrors, {});

  const stepResult = validateRegistrationStep(3, draft);
  assert.equal(stepResult.valid, true);
  assert.equal(stepResult.fieldErrors.directorsCount, undefined);
});

test("2. OPC: missing promoter triggers appropriate promoter validation error", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.directors = [];
  draft.opcNominee = createValidNominee();

  const guardResult = validatePromotersNavigationGuard({ draft });
  assert.equal(guardResult.canNavigate, false);
  assert.ok(guardResult.fieldErrors.directorsCount);
  assert.match(guardResult.errorMessage || '', /director or partner is required|promoter/i);
});

test("3. OPC: invalid promoter details (e.g. invalid PAN or Name) trigger validation errors", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  const invalidDir = { ...createValidDirector("dir-1"), pan: "INVALID" };
  draft.directors = [invalidDir];
  draft.opcNominee = createValidNominee();

  const guardResult = validatePromotersNavigationGuard({ draft });
  assert.equal(guardResult.canNavigate, false);
  assert.ok(guardResult.fieldErrors[`dir_${invalidDir.id}_pan`]);
});

test("4. OPC: missing nominee details trigger validation errors even when promoter is valid", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.directors = [createValidDirector("dir-1")];
  draft.opcNominee = { ...createValidNominee(), name: "" };

  const guardResult = validatePromotersNavigationGuard({ draft });
  assert.equal(guardResult.canNavigate, false);
  assert.ok(guardResult.fieldErrors.nominee_name);
  assert.equal(guardResult.errorMessage, "Please enter valid OPC Nominee details.");
});

test("5. OPC: buildCompanyRegistrationPayload maps sole promoter with 100% shareholding", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.company.authorizedCapital = 100000;
  draft.company.paidUpCapital = 100000;
  draft.company.faceValuePerShare = 10;
  draft.company.numberOfShares = 10000;
  draft.company.primaryActivity = "Software development";
  draft.company.nicCode = "62011";
  draft.company.proposedName1 = "Acme Technologies";
  draft.company.proposedName2 = "Acme Solutions";
  draft.company.registeredAddressLine = "123 Tech Park";
  draft.company.registeredCity = "Bengaluru";
  draft.company.registeredState = "Karnataka";
  draft.company.registeredPincode = "560001";
  draft.company.companyEmail = "info@acme.com";
  draft.company.companyMobile = "9876543210";
  draft.directors = [createValidDirector("dir-1")];
  draft.opcNominee = createValidNominee();

  const payload = buildCompanyRegistrationPayload(draft);
  assert.ok(payload.directors.length === 1, "Must have exactly 1 director in payload");
  assert.equal(payload.directors[0].name, "Arjun Verma");
  assert.equal(payload.directors[0].sharesPercentage, 100);
  assert.ok(payload.opcNominee);
  assert.equal(payload.opcNominee?.name, "Pooja Verma");
});

test("6. OPC: mapDraftToPromotersDto prioritizes saved director record", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.directors = [createValidDirector("dir-1")];
  draft.opcNominee = createValidNominee();

  const promoters = mapDraftToPromotersDto(draft, "CR-123");
  assert.ok(promoters.length >= 1);
  assert.equal(promoters[0].fullName, "Arjun Verma");
  assert.equal(promoters[0].panNumber, "ABCPE1234F");
});

test("7. Private Limited and LLP: retain their existing minimum promoter/partner requirements", () => {
  const pvtDraft = getInitialDraft();
  pvtDraft.company.companyType = "Private Limited";
  pvtDraft.directors = [createValidDirector("dir-1")];

  const pvt1Result = validateRegistrationStep(3, pvtDraft);
  assert.equal(pvt1Result.valid, false, "Private Limited requires at least 2 directors");
  assert.match(pvt1Result.fieldErrors.directorsCount, /At least 2 promoter/);

  pvtDraft.directors.push(createValidDirector("dir-2"));
  const pvt2Result = validateRegistrationStep(3, pvtDraft);
  assert.equal(pvt2Result.valid, true, "Private Limited passes with 2 directors");

  const llpDraft = getInitialDraft();
  llpDraft.company.companyType = "Limited Liability Partnership (LLP)";
  llpDraft.directors = [createValidDirector("dir-1")];
  const llp1Result = validateRegistrationStep(3, llpDraft);
  assert.equal(llp1Result.valid, false, "LLP requires at least 2 partners");
  assert.match(llp1Result.fieldErrors.directorsCount, /At least 2 promoter/);
});

test("8. Store: setCompanyType(OPC) preserves or creates exactly 1 director with 100% shareholding without duplicates", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Initially select OPC with 0 directors
  store.setCompanyType("One Person Company (OPC)");
  let draft = useCompanyRegistrationStore.getState().draft;
  assert.equal(draft.directors.length, 1);
  assert.equal(draft.directors[0].sharesPercentage, 100);

  // If already has 1 director, setting OPC again does not create duplicate
  store.updateDirector(draft.directors[0].id, { name: "Sole Founder" });
  store.setCompanyType("One Person Company (OPC)");
  draft = useCompanyRegistrationStore.getState().draft;
  assert.equal(draft.directors.length, 1);
  assert.equal(draft.directors[0].name, "Sole Founder");
  assert.equal(draft.directors[0].sharesPercentage, 100);
});

test("9. OPC UI & labeling: StepPromoters and PromoterDirectorCard label sole member clearly", () => {
  const promotersSrc = fs.readFileSync(
    path.resolve(__dirname, '../../modules/company-registration/components/steps/StepPromoters.tsx'),
    'utf-8'
  );
  const cardSrc = fs.readFileSync(
    path.resolve(__dirname, '../../modules/company-registration/components/steps/PromoterDirectorCard.tsx'),
    'utf-8'
  );
  const reviewSrc = fs.readFileSync(
    path.resolve(__dirname, '../../modules/company-registration/components/steps/StepReviewApplication.tsx'),
    'utf-8'
  );

  // StepPromoters has Sole Member / Director Details heading for OPC
  assert.ok(
    promotersSrc.includes("isOpc ? 'Sole Member / Director Details' : 'Promoter / Director Details'"),
    "StepPromoters must label section as Sole Member / Director Details when OPC"
  );

  // PromoterDirectorCard has Sole Member / Director Details title
  assert.ok(
    cardSrc.includes("isOpc ? 'Sole Member / Director Details' : `Director #${index + 1}`"),
    "PromoterDirectorCard must label card title as Sole Member / Director Details when OPC"
  );

  // Review Application has Sole Member / Director Details title
  assert.ok(
    reviewSrc.includes('isOpc ? "Sole Member / Director Details" : "Promoter / Director Details"'),
    "StepReviewApplication must label section as Sole Member / Director Details when OPC"
  );
});

test("10. OPC error messaging: uses Sole Member / Director instead of Director #1", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.directors = [{ ...createValidDirector("dir-1"), name: "" }];
  draft.opcNominee = createValidNominee();

  const guardResult = validatePromotersNavigationGuard({ draft });
  assert.equal(guardResult.canNavigate, false);
  assert.ok(guardResult.errorMessage?.includes("Sole Member / Director"));
  assert.ok(!guardResult.errorMessage?.includes("Director #1"));
});
