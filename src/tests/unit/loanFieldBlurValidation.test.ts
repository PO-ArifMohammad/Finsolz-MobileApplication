/// <reference types="node" />
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, test } from "node:test";
import { useLoansStore } from "../../modules/loans/store/loansStore";

const loansRoot = path.resolve(__dirname, "../../modules/loans");
const read = (p: string) => fs.readFileSync(path.join(loansRoot, p), "utf8");

const store = () => useLoansStore.getState();
const blur = (module: Parameters<ReturnType<typeof store>["validateLoanField"]>[0], field: string, key?: string) =>
  store().validateLoanField(module, field, key);

describe("a field is validated, and its error shown, as soon as it loses focus", () => {
  beforeEach(() => store().resetAll());

  test("Machinery: a one-letter name shows its error at once; fixing it clears the error", () => {
    useLoansStore.setState({ machineryFormData: { ...store().machineryFormData, machineryName: "A" } });
    blur("machinery", "machineryName");
    assert.match(store().machineryErrors.machineryName ?? "", /at least 2 characters/);

    useLoansStore.setState({ machineryFormData: { ...store().machineryFormData, machineryName: "CNC Lathe" } });
    blur("machinery", "machineryName");
    assert.equal(store().machineryErrors.machineryName, undefined);
  });

  test("Machinery: an empty required amount is reported on blur, but other fields stay quiet", () => {
    blur("machinery", "requestedLoanAmount");
    assert.ok(store().machineryErrors.requestedLoanAmount);
    assert.equal(store().machineryErrors.machineryName, undefined, "other fields are left alone");
    assert.equal(store().machineryErrors.approximateMachineryCost, undefined);
  });

  test("Vehicle: model and amount are validated on blur", () => {
    useLoansStore.setState({
      vehicleFormData: { ...store().vehicleFormData, model: "X", requestedLoanAmount: "12.345" },
    });
    blur("vehicle", "model");
    blur("vehicle", "requestedLoanAmount");
    assert.match(store().vehicleErrors.model ?? "", /at least 2 characters/);
    assert.match(store().vehicleErrors.requestedLoanAmount ?? "", /2 decimal places/);
  });

  test("Project Finance: short project name, bad location and oversized amount", () => {
    useLoansStore.setState({
      projectFinanceFormData: {
        ...store().projectFinanceFormData,
        projectName: "P",
        projectLocation: "!!!",
        totalProjectCost: "99999999999999",
      },
    });
    blur("projectFinance", "projectName");
    blur("projectFinance", "projectLocation");
    blur("projectFinance", "totalProjectCost");
    assert.match(store().projectFinanceErrors.projectName ?? "", /at least 2 characters/);
    assert.ok(store().projectFinanceErrors.projectLocation);
    assert.match(store().projectFinanceErrors.totalProjectCost ?? "", /cannot exceed/);
  });

  test("MSME: a plain field and a nested address field both validate on blur", () => {
    blur("msme", "businessName");
    assert.ok(store().msmeErrors.businessName, "required");

    useLoansStore.setState({
      msmeFormData: {
        ...store().msmeFormData,
        operatingAddress: { ...store().msmeFormData.operatingAddress, city: "12345" },
      },
    });
    blur("msme", "operatingAddress.city");
    assert.ok(store().msmeErrors["operatingAddress.city"]);
    assert.equal(store().msmeErrors["operatingAddress.street"], undefined);
  });

  test("Personal: employer name and salary are validated on blur", () => {
    useLoansStore.setState({
      personalFormData: {
        ...store().personalFormData,
        employmentType: "salaried",
        employerName: "A",
        companyName: "A",
        monthlyNetSalary: "5000",
      },
    });
    blur("personal", "employerName");
    blur("personal", "monthlyNetSalary");
    assert.ok(store().personalErrors.employerName);
    assert.match(store().personalErrors.monthlyNetSalary ?? "", /at least/);
  });

  test("Property: an invalid city and PIN are reported on blur", () => {
    useLoansStore.setState({ propertyFormData: { ...store().propertyFormData, city: "1234", pinCode: "12" } });
    blur("property", "city");
    blur("property", "pinCode");
    assert.ok(store().propertyErrors.city);
    assert.ok(store().propertyErrors.pinCode);
  });

  test("Home: an invalid amount is reported on blur and a valid one clears it", () => {
    useLoansStore.setState({ homeLoanFormData: { ...store().homeLoanFormData, loanAmount: "abc", requestedAmount: "abc" } });
    blur("home", "loanAmount");
    assert.ok(store().homeLoanErrors.loanAmount);
    useLoansStore.setState({ homeLoanFormData: { ...store().homeLoanFormData, loanAmount: "2500000", requestedAmount: "2500000" } });
    blur("home", "loanAmount");
    assert.equal(store().homeLoanErrors.loanAmount, undefined);
  });
});

describe("spaces around an answer are removed when the field loses focus", () => {
  beforeEach(() => store().resetAll());

  test("leading and trailing spaces are trimmed in the stored value", () => {
    useLoansStore.setState({ propertyFormData: { ...store().propertyFormData, city: "  Pune " } });
    blur("property", "city");
    assert.equal(store().propertyFormData.city, "Pune");
  });

  test("nested address values are trimmed too", () => {
    useLoansStore.setState({
      msmeFormData: {
        ...store().msmeFormData,
        operatingAddress: { ...store().msmeFormData.operatingAddress, street: " MG Road  " },
      },
    });
    blur("msme", "operatingAddress.street");
    assert.equal(store().msmeFormData.operatingAddress.street, "MG Road");
  });

  test("double spaces typed or pasted are collapsed as the customer types", () => {
    store().setMachineryLoanField("machineryName", "CNC    Turning   Machine");
    assert.equal(store().machineryFormData.machineryName, "CNC Turning Machine");
    store().setProjectFinanceField("projectName", "   Solar    Park");
    assert.equal(store().projectFinanceFormData.projectName, "Solar Park");
  });
});

describe("every text and amount input is wired (nothing was missed)", () => {
  const screens: [string, string][] = [
    ["machinery/screens/MachineryLoanScreen/MachineryLoanScreen.tsx", "machinery"],
    ["vehicle/screens/VehicleLoanScreen/VehicleLoanScreen.tsx", "vehicle"],
    ["projectFinance/screens/ProjectFinanceScreen/ProjectFinanceScreen.tsx", "projectFinance"],
    ["homeLoan/screens/HomeLoanRequirementScreen/HomeLoanRequirementScreen.tsx", "home"],
    ["msme/screens/MsmeLoanScreen/MsmeLoanScreen.tsx", "msme"],
  ];

  for (const [file, module] of screens) {
    test(`${module}: every amount input and text input validates on blur`, () => {
      const src = read(file);
      const blocks = src.match(/<(MoneyInputField|EmojiFreeTextInput|TextInput)\b[\s\S]*?\/>/g) ?? [];
      assert.ok(blocks.length > 0);
      for (const block of blocks) {
        assert.match(block, /onBlur=/, `${file}: ${block.slice(0, 80)}`);
      }
      assert.match(src, new RegExp(`blurField\\("${module}"`));
    });
  }

  test("every text input has a maximum length", () => {
    for (const [file] of screens) {
      const blocks = read(file).match(/<(EmojiFreeTextInput|TextInput)\b[\s\S]*?\/>/g) ?? [];
      for (const block of blocks) assert.match(block, /maxLength=/, `${file}: ${block.slice(0, 80)}`);
    }
    assert.match(read("property/components/PropertyTextField/PropertyTextField.tsx"), /maxLength=\{maxLength\}/);
    assert.match(read("personalLoan/components/PersonalIncomeSections/PersonalNameField.tsx"), /maxLength=\{80\}/);
  });

  test("Property and Personal shared fields forward the blur", () => {
    assert.match(read("property/components/PropertyTextField/PropertyTextField.tsx"), /onBlur=\{onBlur\}/);
    assert.match(read("personalLoan/components/PersonalIncomeSections/PersonalNameField.tsx"), /onBlur=\{onBlur\}/);
    assert.match(read("components/MoneyInputField/MoneyInputField.tsx"), /onBlur=\{onBlur\}/);
    for (const f of [
      "property/components/PropertySections/PropertyDetailsSection.tsx",
      "property/components/PropertySections/PropertyRequirementSection.tsx",
      "personalLoan/components/PersonalIncomeSections/PersonalSalariedSection.tsx",
      "personalLoan/components/PersonalIncomeSections/PersonalSelfEmployedSection.tsx",
    ]) {
      const src = read(f);
      const inputs = src.match(/<(PropertyTextField|PersonalNameField|MoneyInputField)\b[\s\S]*?\/>/g) ?? [];
      for (const block of inputs) assert.match(block, /onBlur=/, `${f}: ${block.slice(0, 70)}`);
    }
    assert.match(read("personalLoan/screens/PersonalLoanScreen/PersonalLoanScreen.tsx"), /blurField\("personal", "loanAmount"\)/);
  });

  test("field lengths match what each placeholder asks for", () => {
    const msme = read("msme/screens/MsmeLoanScreen/MsmeLoanScreen.tsx");
    const udyam = msme.match(/<EmojiFreeTextInput[\s\S]*?udyamRegistrationNumber\}[\s\S]*?\/>/)?.[0] ?? "";
    assert.match(udyam, /maxLength=\{19\}/, "UDYAM-XX-00-0000000 is 19 characters");
    const employees = msme.match(/<EmojiFreeTextInput[\s\S]*?numberOfEmployees\}[\s\S]*?\/>/)?.[0] ?? "";
    assert.match(employees, /maxLength=\{5\}/, "at most 50,000 employees is 5 digits");
  });
});
