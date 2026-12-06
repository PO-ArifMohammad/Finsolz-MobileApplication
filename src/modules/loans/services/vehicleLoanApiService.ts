import { roundToPaise } from "../utils/moneyInput";
import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { VehicleLoanFormData } from "../vehicle/types/vehicleLoan.types";
import type { LoanDocumentUpload } from "../types/loanReview.types";
import {
  resolveBaseUrl,
  normalizeUri,
  resolveMimeType,
  parseAmount,
  authenticatedFetch,
  uploadViaXhr,
} from "./loanApiHelper";

/**
 * Maps frontend Vehicle Condition to backend enum.
 */
function mapVehicleCondition(condition?: string): string {
  if (!condition) return "NEW";
  const norm = condition.trim().toLowerCase();
  if (norm.includes("used")) return "USED";
  return "NEW";
}

/**
 * Maps frontend Vehicle Category to backend enum.
 */
function mapVehicleCategory(category?: string): string {
  if (!category) return "CAR";
  const norm = category.trim().toLowerCase();
  if (norm.includes("two") || norm.includes("bike") || norm.includes("scooter")) return "TWO_WHEELER";
  if (norm.includes("commercial")) return "COMMERCIAL_VEHICLE";
  if (norm.includes("other")) return "OTHER";
  return "CAR";
}

/**
 * Maps frontend Dealer Selection to backend enum.
 */
function mapDealerSelection(dealerSelected?: string): string {
  if (!dealerSelected) return "YES";
  return dealerSelected.trim().toLowerCase() === "no" ? "NO" : "YES";
}

/**
 * Maps frontend Purchase Timeline to backend enum.
 */
function mapPurchaseTimeline(timeline?: string): string {
  if (!timeline) return "WITHIN_30_DAYS";
  const norm = timeline.trim().toLowerCase();
  if (norm.includes("7")) return "WITHIN_7_DAYS";
  if (norm.includes("30")) return "WITHIN_30_DAYS";
  if (norm.includes("1") || norm.includes("3") || norm.includes("month")) return "ONE_TO_THREE_MONTHS";
  if (norm.includes("explor")) return "JUST_EXPLORING";
  return "WITHIN_30_DAYS";
}

/**
 * Maps frontend Indian State / UT name to backend RegistrationState enum.
 */
function mapRegistrationState(stateName?: string): string {
  if (!stateName) return "TELANGANA";
  const key = stateName.trim().toLowerCase();

  const stateMap: Record<string, string> = {
    "andhra pradesh": "ANDHRA_PRADESH",
    "arunachal pradesh": "ARUNACHAL_PRADESH",
    "assam": "ASSAM",
    "bihar": "BIHAR",
    "chandigarh": "CHANDIGARH",
    "chhattisgarh": "CHHATTISGARH",
    "dadra and nagar haveli and daman and diu": "DADRA_AND_NAGAR_HAVELI_AND_DAMAN_AND_DIU",
    "delhi (nct)": "DELHI_NCT",
    "delhi": "DELHI_NCT",
    "goa": "GOA",
    "gujarat": "GUJARAT",
    "haryana": "HARYANA",
    "himachal pradesh": "HIMACHAL_PRADESH",
    "jammu and kashmir": "JAMMU_AND_KASHMIR",
    "jharkhand": "JHARKHAND",
    "karnataka": "KARNATAKA",
    "kerala": "KERALA",
    "ladakh": "LADAKH",
    "lakshadweep": "LAKSHADWEEP",
    "madhya pradesh": "MADHYA_PRADESH",
    "maharashtra": "MAHARASHTRA",
    "manipur": "MANIPUR",
    "meghalaya": "MEGHALAYA",
    "mizoram": "MIZORAM",
    "nagaland": "NAGALAND",
    "odisha": "ODISHA",
    "puducherry": "PUDUCHERRY",
    "punjab": "PUNJAB",
    "rajasthan": "RAJASTHAN",
    "sikkim": "SIKKIM",
    "tamil nadu": "TAMIL_NADU",
    "telangana": "TELANGANA",
    "tripura": "TRIPURA",
    "uttar pradesh": "UTTAR_PRADESH",
    "uttarakhand": "UTTARAKHAND",
    "west bengal": "WEST_BENGAL",
  };

  if (stateMap[key]) {
    return stateMap[key];
  }

  const cleaned = key
    .replace(/[\s()]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toUpperCase();

  return cleaned || "TELANGANA";
}

/**
 * Vehicle Loan API Service (aligned with Property, GST & ITR service architecture).
 */
export const vehicleLoanApiService = {
  buildVehicleLoanDto(payload: LoanSubmissionPayload) {
    const form = payload.vehicleFormData as VehicleLoanFormData | undefined;

    const rawLoanAmount = parseAmount(form?.requestedLoanAmount) || 500000;
    const requestedLoanAmount = Math.max(10000, roundToPaise(rawLoanAmount));

    const rawVehiclePrice = parseAmount(form?.approximateVehiclePrice) || 800000;
    const approximateVehiclePrice = Math.max(10000, roundToPaise(rawVehiclePrice));

    const vehicleMake = form?.make?.trim() || "Maruti Suzuki";
    const vehicleModel = form?.model?.trim() || "Swift";
    const dealerSelected = mapDealerSelection(form?.dealerSelected);
    const dealerName =
      dealerSelected === "YES" ? form?.dealerName?.trim() || "Authorized Dealer" : undefined;

    return {
      requestedLoanAmount,
      vehicleCondition: mapVehicleCondition(form?.vehicleCondition),
      vehicleCategory: mapVehicleCategory(form?.vehicleCategory),
      vehicleMake,
      vehicleModel,
      approximateVehiclePrice,
      dealerSelected,
      dealerName,
      purchaseTimeline: mapPurchaseTimeline(form?.purchaseTimeline),
      registrationState: mapRegistrationState(form?.registrationState),
    };
  },

  async createDraftApplication(payload: LoanSubmissionPayload): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/vehicle-loan/application`;
    const dto = this.buildVehicleLoanDto(payload);

    logger.info("[VehicleLoanApi] Creating initial draft via POST...", { url });
    const responseText = await authenticatedFetch(url, "POST", dto);

    try {
      const parsed = JSON.parse(responseText);
      return parsed.vehicleLoanId || parsed.id || responseText.replace(/^"|"$/g, "").trim();
    } catch {
      return responseText.replace(/^"|"$/g, "").trim();
    }
  },

  async updateDraftApplication(
    vehicleLoanId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/vehicle-loan/application/${encodeURIComponent(vehicleLoanId)}`;
    const dto = this.buildVehicleLoanDto(payload);

    logger.info("[VehicleLoanApi] Updating application via PUT...", { url });
    await authenticatedFetch(url, "PUT", dto);
    return vehicleLoanId;
  },

  async saveDraftApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<string> {
    if (existingDraftId && existingDraftId.trim()) {
      try {
        return await this.updateDraftApplication(existingDraftId.trim(), payload);
      } catch (err: any) {
        const msg = String(err?.message || "");
        if (msg.includes("404") || msg.toLowerCase().includes("not found")) {
          logger.warn(`[VehicleLoanApi] Draft ${existingDraftId} not found (404). Falling back to POST...`);
          return await this.createDraftApplication(payload);
        }
        throw err;
      }
    }
    return this.createDraftApplication(payload);
  },

  async uploadDocuments(
    vehicleLoanId: string,
    documents: LoanDocumentUpload[]
  ): Promise<void> {
    if (!documents || documents.length === 0) return;

    const baseUrl = await resolveBaseUrl();
    const uploadUrl = `${baseUrl}/loan/vehicle-loan/application/${encodeURIComponent(vehicleLoanId)}/documents`;

    const formData = new FormData();
    let hasFiles = false;

    for (const doc of documents) {
      const docId = doc.documentId || doc.id;
      if (!doc.fileUri) continue;

      const fileUri = normalizeUri(doc.fileUri);
      const fileName = doc.fileName || `${docId}.pdf`;
      const mimeType = resolveMimeType(fileName, doc.mimeType);

      let partName: string | null = null;
      if (docId === "vehicle_new_quotation" || docId.includes("quotation")) {
        partName = "vehicleQuotation";
      } else if (docId === "vehicle_booking_receipt" || docId.includes("booking")) {
        partName = "bookingReceipt";
      } else if (docId === "vehicle_used_rc_copy" || docId.includes("rc")) {
        partName = "rcCopy";
      }

      if (partName) {
        appendFilePart(formData, partName, {
          uri: fileUri,
          name: fileName,
          type: mimeType,
        });
        hasFiles = true;
      }
    }

    if (!hasFiles) return;

    logger.info(`[VehicleLoanApi] Uploading documents for application ${vehicleLoanId}...`);
    try {
      await uploadViaXhr(uploadUrl, "POST", formData);
    } catch {
      await uploadViaXhr(uploadUrl, "PUT", formData);
    }
  },

  async submitDraftApplication(vehicleLoanId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/vehicle-loan/application/${encodeURIComponent(vehicleLoanId)}/submit`;

    logger.info("[VehicleLoanApi] Submitting vehicle loan application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    try {
      const parsed = JSON.parse(responseText);
      return parsed.vehicleLoanId || parsed.id || responseText.replace(/^"|"$/g, "").trim() || vehicleLoanId;
    } catch {
      return responseText.replace(/^"|"$/g, "").trim() || vehicleLoanId;
    }
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const vehicleLoanId = await this.saveDraftApplication(payload, existingDraftId);

    if (payload.documents && payload.documents.length > 0) {
      try {
        await this.uploadDocuments(vehicleLoanId, payload.documents);
      } catch (uploadError) {
        logger.error("[VehicleLoanApi] Error uploading vehicle documents:", { uploadError });
      }
    }

    const finalApplicationId = await this.submitDraftApplication(vehicleLoanId);

    return {
      applicationId: finalApplicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};

