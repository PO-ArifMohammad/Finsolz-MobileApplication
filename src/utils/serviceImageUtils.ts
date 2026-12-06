import type { ImageSourcePropType } from "react-native";

const GST_SERVICE_IMAGES: Record<string, ImageSourcePropType> = {
  "gst-amendment": require("@/../assets/images/services/gst/gst_amendment.png"),
  "legal-business-name": require("@/../assets/images/services/gst/legal_business_name.png"),
  "gst-registration": require("@/../assets/images/services/gst/gst_registration.png"),
  "gst-filing": require("@/../assets/images/services/gst/gst_filing.png"),
  "gst-cancellation": require("@/../assets/images/services/gst/gst_cancellation.png"),
  "gst-certificate": require("@/../assets/images/services/gst/gst_certificate.png"),
  "gst-compliance": require("@/../assets/images/services/gst/gst_compliance.png"),
};

const ITR_SERVICE_IMAGES: Record<string, ImageSourcePropType> = {
  "revised-itr": require("@/../assets/images/services/itr/revised_itr.png"),
  "itr-filing": require("@/../assets/images/services/itr/itr_filing.png"),
  "tds-refund": require("@/../assets/images/services/itr/tds_refund.png"),
  "tax-notice-assistance": require("@/../assets/images/services/itr/tax_notice_assistance.png"),
  "previous-year-itr": require("@/../assets/images/services/itr/previous_year_itr.png"),
};

const LOAN_SERVICE_IMAGES: Record<string, ImageSourcePropType> = {
  "personal-loan": require("@/../assets/images/services/loans/personal_loan.png"),
  "home-loan": require("@/../assets/images/services/loans/home_loan.png"),
  "business-loan": require("@/../assets/images/services/loans/business_working_capital.png"),
  "working-capital": require("@/../assets/images/services/loans/business_working_capital.png"),
  "business-working-capital": require("@/../assets/images/services/loans/business_working_capital.png"),
  "msme-loan": require("@/../assets/images/services/loans/msme_loan.png"),
  "machinery-loan": require("@/../assets/images/services/loans/machinery_loan.png"),
  "property-loan": require("@/../assets/images/services/loans/property_loan.png"),
  "vehicle-loan": require("@/../assets/images/services/loans/vehicle_loan.png"),
  "project-finance": require("@/../assets/images/services/loans/project_finance.png"),
};

const CATEGORY_3D_IMAGES: Record<string, ImageSourcePropType> = {
  GST: require("@/../assets/images/services_3d/gst.png"),
  ITR: require("@/../assets/images/services_3d/itr.png"),
  LOANS: require("@/../assets/images/services_3d/loans.png"),
  BUSINESS: require("@/../assets/images/services_3d/business.png"),
  INCORPORATION: require("@/../assets/images/services_3d/incorporation.png"),
};

export function getServiceIconImage(
  serviceId?: string,
  serviceName?: string,
  category?: string
): ImageSourcePropType {
  const sid = (serviceId || "").toLowerCase();
  const sname = (serviceName || "").toLowerCase();
  const cat = (category || "").toUpperCase();

  // 1. Direct serviceId lookups
  if (sid && GST_SERVICE_IMAGES[sid]) return GST_SERVICE_IMAGES[sid];
  if (sid && ITR_SERVICE_IMAGES[sid]) return ITR_SERVICE_IMAGES[sid];
  if (sid && LOAN_SERVICE_IMAGES[sid]) return LOAN_SERVICE_IMAGES[sid];

  // 2. Keyword heuristic lookups
  if (sname.includes("amendment") || sid.includes("amendment")) return GST_SERVICE_IMAGES["gst-amendment"];
  if (sname.includes("registration") && (cat === "GST" || sname.includes("gst"))) return GST_SERVICE_IMAGES["gst-registration"];
  if (sname.includes("revised") && (cat === "ITR" || sname.includes("itr"))) return ITR_SERVICE_IMAGES["revised-itr"];
  if (sname.includes("tds")) return ITR_SERVICE_IMAGES["tds-refund"];
  if (sname.includes("notice")) return ITR_SERVICE_IMAGES["tax-notice-assistance"];
  if (sname.includes("filing") && (cat === "GST" || sname.includes("gst"))) return GST_SERVICE_IMAGES["gst-filing"];
  if (sname.includes("filing") && (cat === "ITR" || sname.includes("itr"))) return ITR_SERVICE_IMAGES["itr-filing"];

  // 3. Category 3D Fallbacks
  if (cat && CATEGORY_3D_IMAGES[cat]) return CATEGORY_3D_IMAGES[cat];

  // 4. Default 3D image
  return CATEGORY_3D_IMAGES.GST;
}
