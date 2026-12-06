/// <reference types="node" />
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { validateLoanDocumentFile } from "../../modules/loans/validation/loanDocumentsValidation";
import { getProjectFinanceDocuments } from "../../modules/loans/projectFinance/constants/projectFinanceDocuments";
import { MAX_DOCUMENT_SIZE_BYTES } from "../../modules/loans/constants/loanDocuments";

const loansRoot = path.resolve(__dirname, "../../modules/loans");
const read = (p: string) => fs.readFileSync(path.join(loansRoot, p), "utf8");

describe("every loan uses the shared document card (same UI as Projects)", () => {
  const screen = read("screens/LoanDocumentUploadScreen/LoanDocumentUploadScreen.tsx");

  test("the one loans upload screen renders GstDocumentCard", () => {
    assert.match(screen, /import \{ GstDocumentCard \} from "@\/modules\/gst\/components\/GstDocumentCard"/);
    assert.match(screen, /<GstDocumentCard/);
    assert.match(screen, /iconBg: "#FFF1E8"/, "the same orange icon tile as the Projects screen");
  });

  test("the old card, bottom sheet and preview modal are gone from it", () => {
    assert.doesNotMatch(screen, /DocumentRequirementCard|DocumentUploadBottomSheet|DocumentPreviewModal/);
    assert.equal(fs.existsSync(path.join(loansRoot, "components/DocumentRequirementCard")), false);
  });

  test("it is the only document screen: every loan product reaches it, none has its own", () => {
    const screens = fs.readdirSync(path.join(loansRoot, "screens"));
    assert.ok(screens.includes("LoanDocumentUploadScreen"));
    const own = fs
      .readdirSync(loansRoot, { recursive: true })
      .map(String)
      .filter((f) => /DocumentUploadScreen\.tsx$/.test(f) && !f.startsWith("screens"));
    assert.deepEqual(own, []);
  });

  test("the continue label and edit-mode behaviour are unchanged", () => {
    assert.ok(screen.includes("getContinueLabel("));
    assert.ok(screen.includes("isEditMode={isEditMode}"));
    assert.ok(screen.includes("isRevisit"));
  });
});

describe("the shared card still obeys the loan document rules", () => {
  const requirement = getProjectFinanceDocuments()[0];
  const file = (name: string, mimeType: string, size = 100_000) => ({ uri: `file:///${name}`, name, mimeType, size });

  test("PDF, JPG and PNG are accepted", () => {
    assert.equal(validateLoanDocumentFile(file("id.pdf", "application/pdf"), requirement), null);
    assert.equal(validateLoanDocumentFile(file("id.jpg", "image/jpeg"), requirement), null);
    assert.equal(validateLoanDocumentFile(file("id.png", "image/png"), requirement), null);
  });

  test("types the card's picker allows but loans do not (spreadsheet, Word, JSON) are rejected", () => {
    assert.ok(validateLoanDocumentFile(file("a.xlsx", "application/vnd.ms-excel"), requirement));
    assert.ok(validateLoanDocumentFile(file("a.docx", "application/msword"), requirement));
    assert.ok(validateLoanDocumentFile(file("a.json", "application/json"), requirement));
  });

  test("an oversized or empty file is rejected", () => {
    assert.ok(validateLoanDocumentFile(file("big.pdf", "application/pdf", MAX_DOCUMENT_SIZE_BYTES + 1), requirement));
    assert.ok(validateLoanDocumentFile(file("empty.pdf", "application/pdf", 0), requirement));
  });
});
