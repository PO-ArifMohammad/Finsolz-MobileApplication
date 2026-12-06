import type { StoreApi } from "zustand";
import { validateHomeLoanRequirementForm } from "../homeLoan/validation/homeLoanValidation";
import { validateMachineryLoanForm } from "../machinery/validation/machineryLoanValidation";
import { validateMsmeLoanForm } from "../msme/validation/msmeLoanValidation";
import { validatePersonalLoanForm } from "../personalLoan/validation/personalLoanValidation";
import { validateProjectFinanceForm } from "../projectFinance/validation/projectFinanceValidation";
import { validatePropertyLoanForm } from "../property/validation/propertyLoanValidation";
import { validateVehicleLoanForm } from "../vehicle/validation/vehicleLoanValidation";
import type { LoansStoreState } from "./loansStore.types";

/** The loan products whose forms validate a single field as soon as the customer leaves it. */
export type LoanFieldModule =
  | "personal"
  | "home"
  | "property"
  | "vehicle"
  | "machinery"
  | "msme"
  | "projectFinance";

type ModuleConfig = {
  form: keyof LoansStoreState;
  errors: keyof LoansStoreState;
  validate: (state: LoansStoreState) => Record<string, string | undefined>;
};

/** Where each product keeps its form and its errors, and how the whole form is validated. */
const MODULES: Record<LoanFieldModule, ModuleConfig> = {
  personal: {
    form: "personalFormData",
    errors: "personalErrors",
    validate: (s) => validatePersonalLoanForm(s.personalFormData).errors,
  },
  home: {
    form: "homeLoanFormData",
    errors: "homeLoanErrors",
    validate: (s) => validateHomeLoanRequirementForm(s.homeLoanFormData).errors,
  },
  property: {
    form: "propertyFormData",
    errors: "propertyErrors",
    validate: (s) => validatePropertyLoanForm(s.propertyFormData).errors,
  },
  vehicle: {
    form: "vehicleFormData",
    errors: "vehicleErrors",
    validate: (s) => validateVehicleLoanForm(s.vehicleFormData, s.invalidVehicleMoneyFields).errors,
  },
  machinery: {
    form: "machineryFormData",
    errors: "machineryErrors",
    validate: (s) => validateMachineryLoanForm(s.machineryFormData, s.invalidMachineryMoneyFields).errors,
  },
  msme: {
    form: "msmeFormData",
    errors: "msmeErrors",
    validate: (s) => validateMsmeLoanForm(s.msmeFormData, s.invalidMsmeMoneyFields).errors,
  },
  projectFinance: {
    form: "projectFinanceFormData",
    errors: "projectFinanceErrors",
    validate: (s) => validateProjectFinanceForm(s.projectFinanceFormData).errors,
  },
};

type Tree = Record<string, unknown>;

/** The value at a path such as "city" or "operatingAddress.city". */
export function readPath(form: Tree, path: string): unknown {
  return path.split(".").reduce<unknown>((node, key) => (node as Tree | undefined)?.[key], form);
}

/** A copy of the form with the value at the path replaced. */
export function writePath(form: Tree, path: string, value: unknown): Tree {
  const [head, ...rest] = path.split(".");
  if (rest.length === 0) return { ...form, [head]: value };
  return { ...form, [head]: writePath((form[head] as Tree) ?? {}, rest.join("."), value) };
}

type FieldValidationKeys = "validateLoanField";

export function createLoanFieldValidationActions(
  set: StoreApi<LoansStoreState>["setState"],
  get: StoreApi<LoansStoreState>["getState"]
): Pick<LoansStoreState, FieldValidationKeys> {
  return {
    validateLoanField: (module, field, errorKey = field) => {
      const config = MODULES[module];

      // Spaces left around the answer are removed, so "  Pune " is stored as "Pune".
      const form = get()[config.form] as Tree;
      const value = readPath(form, field);
      if (typeof value === "string" && value !== value.trim()) {
        set({ [config.form]: writePath(form, field, value.trim()) } as Partial<LoansStoreState>);
      }

      // Only this field's message is shown or cleared; the rest of the form is left as it is.
      const problems = config.validate(get());
      set((state) => {
        const next = { ...(state[config.errors] as Record<string, string | undefined>) };
        if (problems[errorKey]) next[errorKey] = problems[errorKey];
        else delete next[errorKey];
        return { [config.errors]: next } as Partial<LoansStoreState>;
      });
    },
  };
}
