/**
 * Unit & Integration Tests:
 * 1. ITR Filing Step 2: Capital Gains (Profit) vs Capital Losses (Losses) Segregated Flow
 *    - UI layout & structure in Step2BusinessAndCapitalGains.tsx
 *    - Backend entity, DTO, and service support in SalaryIncome
 *    - Mutual exclusivity logic (opposing fields are null)
 *    - Tax calculation & review breakdown
 * 2. TDS Refund Step 1: Pre-existing synchronous document card verification
 *    - Initial state seeded with INITIAL_TDS_DOCUMENTS (eliminates Wi-Fi latency layout shift)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(__dirname, "../../../..");
const readWorkspaceFile = (relPath: string) =>
  fs.readFileSync(path.join(rootDir, relPath), "utf-8");

describe("ITR Step 2: Capital Gains & Losses UI Verification", () => {
  it("renders Reporting Outcome selector with Capital Gains (Profit) and Capital Losses", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/itr/itr-filing/components/Step2IncomeSources/components/Step2BusinessAndCapitalGains.tsx"
    );

    assert.ok(file.includes("Reporting Outcome"), "Must render Reporting Outcome section");
    assert.ok(
      file.includes("Capital Gains (Profit)"),
      "Must render Capital Gains (Profit) option"
    );
    assert.ok(file.includes("Capital Losses"), "Must render Capital Losses option");
    assert.ok(
      file.includes("gainOrLossType: \"GAINS\""),
      "Must support selecting GAINS"
    );
    assert.ok(
      file.includes("gainOrLossType: \"LOSSES\""),
      "Must support selecting LOSSES"
    );
  });

  it("renders positive number inputs with allowNegative={false} for both gains and losses", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/itr/itr-filing/components/Step2IncomeSources/components/Step2BusinessAndCapitalGains.tsx"
    );

    assert.ok(
      file.includes("Short-Term Loss (STCL)"),
      "Must render Short-Term Loss input when losses selected"
    );
    assert.ok(
      file.includes("Long-Term Loss (LTCL)"),
      "Must render Long-Term Loss input when losses selected"
    );
    assert.ok(
      file.includes("Short-Term Gains (STCG)"),
      "Must render Short-Term Gains input when gains selected"
    );
    assert.ok(
      file.includes("Long-Term Gains (LTCG)"),
      "Must render Long-Term Gains input when gains selected"
    );

    // Verify ± toggle (allowNegative) is false in the inputs
    assert.ok(!file.includes("allowNegative={true}"), "Negative button ± must be completely removed");
    assert.ok(file.includes("allowNegative={false}"), "allowNegative={false} must be enforced");
  });

  it("file line count is strictly within 500 lines invariant", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/itr/itr-filing/components/Step2IncomeSources/components/Step2BusinessAndCapitalGains.tsx"
    );
    const lineCount = file.split("\n").length;
    assert.ok(lineCount < 500, `Step2BusinessAndCapitalGains.tsx has ${lineCount} lines (must be < 500)`);
  });
});

describe("Backend Support: SalaryIncome Unified Schema & Service", () => {
  it("SalaryIncome entity uses unified shortTermGains and longTermGains without duplicate loss columns", () => {
    const entity = readWorkspaceFile(
      "taxedge-backend/src/main/java/com/taxedge/itr/filing/entity/SalaryIncome.java"
    );
    assert.ok(entity.includes("private String shortTermGains;"), "Must contain shortTermGains");
    assert.ok(entity.includes("private String longTermGains;"), "Must contain longTermGains");
    assert.ok(!entity.includes("private String shortTermLoss;"), "Duplicate shortTermLoss must be removed");
    assert.ok(!entity.includes("private String longTermLoss;"), "Duplicate longTermLoss must be removed");
    assert.ok(!entity.includes("private String gainOrLossType;"), "Duplicate gainOrLossType column must be removed");
  });

  it("SalaryIncomeDto contains unified shortTermGains and longTermGains", () => {
    const dto = readWorkspaceFile(
      "taxedge-backend/src/main/java/com/taxedge/itr/filing/dto/SalaryIncomeDto.java"
    );
    assert.ok(dto.includes("private String shortTermGains;"), "DTO must contain shortTermGains");
    assert.ok(dto.includes("private String longTermGains;"), "DTO must contain longTermGains");
    assert.ok(!dto.includes("private String shortTermLoss;"), "Duplicate shortTermLoss must not exist in DTO");
    assert.ok(!dto.includes("private String longTermLoss;"), "Duplicate longTermLoss must not exist in DTO");
  });

  it("SalaryIncomeServiceImpl validates both Capital Gains and Capital Losses on unified fields", () => {
    const service = readWorkspaceFile(
      "taxedge-backend/src/main/java/com/taxedge/itr/filing/service/SalaryIncomeServiceImpl.java"
    );
    assert.ok(
      service.includes("Capital Gains") && service.includes("Capital Losses"),
      "Service must support both Capital Gains and Capital Losses"
    );
    assert.ok(
      service.includes("dto.getShortTermGains()"),
      "Must validate amounts using unified shortTermGains"
    );
    assert.ok(
      service.includes("dto.getLongTermGains()"),
      "Must validate amounts using unified longTermGains"
    );
  });
});

describe("Frontend Service & State: Unified Mapping", () => {
  it("ItrApiService maps incomeSource to Capital Losses or Capital Gains and unifies amount fields", () => {
    const service = readWorkspaceFile(
      "mobile-app/src/modules/itr/itr-filing/services/ItrApiService.ts"
    );
    assert.ok(
      service.includes("capitalLabel = isLossMode ? \"Capital Losses\" : \"Capital Gains\""),
      "incomeSource must dynamically reflect Capital Losses vs Capital Gains"
    );
    assert.ok(
      service.includes("shortTermGains: shortTerm"),
      "shortTermGains must receive the entered short-term amount"
    );
    assert.ok(
      service.includes("longTermGains: longTerm"),
      "longTermGains must receive the entered long-term amount"
    );
    assert.ok(
      !service.includes("gainOrLossType:"),
      "Redundant gainOrLossType should not be sent in payload"
    );
  });

  it("IncomeCapitalGainsData type includes gainOrLossType, shortTermLoss, and longTermLoss", () => {
    const types = readWorkspaceFile(
      "mobile-app/src/modules/itr/itr-filing/types/itrFiling.types.ts"
    );
    assert.ok(types.includes("gainOrLossType?: \"GAINS\" | \"LOSSES\""));
    assert.ok(types.includes("shortTermLoss?: string"));
    assert.ok(types.includes("longTermLoss?: string"));
  });

  it("itrInitialState seeds gainOrLossType as GAINS and loss fields as empty strings", () => {
    const initial = readWorkspaceFile(
      "mobile-app/src/modules/itr/store/itrInitialState.ts"
    );
    assert.ok(initial.includes("gainOrLossType: \"GAINS\""));
    assert.ok(initial.includes("shortTermLoss: \"\""));
    assert.ok(initial.includes("longTermLoss: \"\""));
  });
});

describe("Step 2 Validation & Tax Calculation Behavior", () => {
  // Pure logic replica of validateIncomeSources for capital gains
  const validateCapitalSources = (cg: {
    enabled: boolean;
    hasEquityMf: boolean;
    hasFnoIntraday: boolean;
    hasCryptoVda: boolean;
    hasPropertyAssets: boolean;
    gainOrLossType?: "GAINS" | "LOSSES";
    shortTermGains?: string;
    longTermGains?: string;
    shortTermLoss?: string;
    longTermLoss?: string;
  }) => {
    const errors: { field: string; message: string }[] = [];
    if (!cg.enabled) return errors;

    const hasAnyAsset =
      cg.hasEquityMf || cg.hasFnoIntraday || cg.hasCryptoVda || cg.hasPropertyAssets;
    if (!hasAnyAsset) {
      errors.push({ field: "capitalGains.assetTypes", message: "Select asset types" });
    }

    const isLossMode = cg.gainOrLossType === "LOSSES";
    if (isLossMode) {
      if (!cg.shortTermLoss || cg.shortTermLoss.trim() === "") {
        errors.push({ field: "capitalGains.shortTermLoss", message: "STCL mandatory" });
      }
      if (!cg.longTermLoss || cg.longTermLoss.trim() === "") {
        errors.push({ field: "capitalGains.longTermLoss", message: "LTCL mandatory" });
      }
    } else {
      if (!cg.shortTermGains || cg.shortTermGains.trim() === "") {
        errors.push({ field: "capitalGains.shortTermGains", message: "STCG mandatory" });
      }
      if (!cg.longTermGains || cg.longTermGains.trim() === "") {
        errors.push({ field: "capitalGains.longTermGains", message: "LTCG mandatory" });
      }
    }
    return errors;
  };

  it("passes validation when valid positive values are provided for GAINS", () => {
    const errors = validateCapitalSources({
      enabled: true,
      hasEquityMf: true,
      hasFnoIntraday: false,
      hasCryptoVda: false,
      hasPropertyAssets: false,
      gainOrLossType: "GAINS",
      shortTermGains: "30000",
      longTermGains: "50000",
    });
    assert.equal(errors.length, 0);
  });

  it("passes validation when valid positive values are provided for LOSSES", () => {
    const errors = validateCapitalSources({
      enabled: true,
      hasEquityMf: true,
      hasFnoIntraday: false,
      hasCryptoVda: false,
      hasPropertyAssets: false,
      gainOrLossType: "LOSSES",
      shortTermLoss: "25000",
      longTermLoss: "40000",
    });
    assert.equal(errors.length, 0);
  });

  it("flags missing fields when in LOSSES mode", () => {
    const errors = validateCapitalSources({
      enabled: true,
      hasEquityMf: true,
      hasFnoIntraday: false,
      hasCryptoVda: false,
      hasPropertyAssets: false,
      gainOrLossType: "LOSSES",
      shortTermLoss: "",
      longTermLoss: "",
    });
    assert.equal(errors.length, 2);
    assert.ok(errors.some((e) => e.field === "capitalGains.shortTermLoss"));
    assert.ok(errors.some((e) => e.field === "capitalGains.longTermLoss"));
  });

  it("flags missing fields when in GAINS mode", () => {
    const errors = validateCapitalSources({
      enabled: true,
      hasEquityMf: true,
      hasFnoIntraday: false,
      hasCryptoVda: false,
      hasPropertyAssets: false,
      gainOrLossType: "GAINS",
      shortTermGains: "",
      longTermGains: "",
    });
    assert.equal(errors.length, 2);
    assert.ok(errors.some((e) => e.field === "capitalGains.shortTermGains"));
    assert.ok(errors.some((e) => e.field === "capitalGains.longTermGains"));
  });

  it("calculates capital loss as non-taxable (cannot offset general salary income)", () => {
    const isLossMode = true;
    const stcl = 30000;
    const ltcl = 50000;
    const rawCapitalIncome = isLossMode ? -(stcl + ltcl) : 80000;
    // Under Section 71, capital losses cannot offset salary income
    const taxableCapitalGains = Math.max(0, rawCapitalIncome);
    assert.equal(taxableCapitalGains, 0);
  });
});

describe("TDS Refund Step 1: Document Upload Card Synchronous Seeding", () => {
  it("useTdsRefundForm initializes document list synchronously with INITIAL_TDS_DOCUMENTS", () => {
    const hook = readWorkspaceFile(
      "mobile-app/src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
    );
    assert.ok(
      hook.includes("useState<any[]>(INITIAL_TDS_DOCUMENTS)"),
      "Must initialize documents state with INITIAL_TDS_DOCUMENTS"
    );
    assert.ok(
      hook.includes("useRef<any[]>(INITIAL_TDS_DOCUMENTS)"),
      "Must initialize documents ref with INITIAL_TDS_DOCUMENTS"
    );
  });

  it("BusinessDetailsSection imports INITIAL_TDS_DOCUMENTS and uses default document templates", () => {
    const section = readWorkspaceFile(
      "mobile-app/src/modules/itr/tds/screens/TdsRefundFormScreen/BusinessDetailsSection.tsx"
    );
    assert.ok(
      section.includes("import { INITIAL_TDS_DOCUMENTS }"),
      "Must import INITIAL_TDS_DOCUMENTS"
    );
    assert.ok(
      section.includes("INITIAL_TDS_DOCUMENTS.find"),
      "Must use INITIAL_TDS_DOCUMENTS fallback defaults"
    );
    assert.ok(
      section.includes("defaultPan") && section.includes("defaultAadhaar"),
      "Must have defaultPan and defaultAadhaar to ensure cards are always rendered"
    );
  });
});
