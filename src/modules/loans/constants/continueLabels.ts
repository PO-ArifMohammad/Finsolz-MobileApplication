/** First screen of every loan (the product details), when a Documents step follows. */
export const CONTINUE_TO_DOCUMENTS_LABEL = "Continue to Documents";
/** Documents screen of every loan; also the details screen when the loan has no Documents step. */
export const CONTINUE_TO_REVIEW_LABEL = "Continue to Review";

/** The one label every loan screen shows when the customer is updating something they completed. */
export const UPDATE_AND_CONTINUE_LABEL = "Update & Continue";

/**
 * "Update & Continue →" when the screen is being edited from Review or revisited after being
 * completed once; otherwise the screen's own first-visit label.
 */
export const getContinueLabel = (
  isUpdate: boolean,
  firstVisitLabel: string
): string => (isUpdate ? UPDATE_AND_CONTINUE_LABEL : firstVisitLabel);
