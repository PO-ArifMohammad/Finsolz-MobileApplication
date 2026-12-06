import type { IdeaApplicationConfig } from "./config";
import type { IdeaFormState } from "./ideaDraftStorage";

/**
 * Free text allows letters, digits and single spaces only: emojis, symbols, line breaks and
 * repeated or leading spaces are removed as the customer types.
 */
export function sanitizeIdeaText(text: string): string {
  return text
    .replace(/[^A-Za-z0-9 ]/g, "")
    .replace(/ {2,}/g, " ")
    .replace(/^ /, "");
}

export type IdeaErrors = Record<string, string>;

/** True when the customer has entered anything (text or a document). */
export function hasIdeaData(form: IdeaFormState): boolean {
  return (
    Object.values(form.values).some((v) => v.trim() !== "") ||
    Object.keys(form.documents).length > 0
  );
}

export function validateIdeaForm(
  config: IdeaApplicationConfig,
  form: IdeaFormState
): IdeaErrors {
  const errors: IdeaErrors = {};
  for (const section of config.sections) {
    for (const field of section.fields) {
      const value = (form.values[field.key] ?? "").trim();
      if (!value) {
        if (field.required) {
          errors[field.key] =
            field.type === "dropdown"
              ? `Please select ${field.label.toLowerCase()}`
              : `${field.label} is required`;
        }
        continue;
      }
      if (field.type === "amount") {
        const digits = value.replace(/,/g, "");
        if (!/^\d+$/.test(digits) || Number(digits) <= 0) {
          errors[field.key] = "Enter a valid amount in whole rupees";
        }
      } else if (field.minLength && value.length < field.minLength) {
        errors[field.key] = `Please enter at least ${field.minLength} characters`;
      }
    }
  }
  for (const doc of config.documents) {
    if (doc.required && !form.documents[doc.id]) {
      errors[`doc:${doc.id}`] = `${doc.name} is required`;
    }
  }
  return errors;
}
