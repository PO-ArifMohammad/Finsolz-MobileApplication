import type {
  CibilScoreResponse,
  CibilInsightMetric,
  CibilFullReportData,
} from "@/types/cibil.types";

/**
 * CIBIL Bureau Provider Service
 * Clean frontend service that interfaces with the credit bureau provider.
 * Built to connect to backend bureau integrations when live, and supplies
 * realistic multi-state provider data for development and testing.
 */

// Simulated provider test fixtures to verify all states
const MOCK_FIXTURES: Record<string, CibilScoreResponse> = {
  successIncrease: {
    score: 754,
    minScore: 300,
    maxScore: 900,
    previousScore: 747,
    scoreDelta: 7,
    lastUpdatedDate: "15 Oct 2026",
    nextReportDate: "15 Nov 2026",
    isFirstTimeCheck: false,
    hasCreditHistory: true,
    fullReportAvailable: true,
    insights: [
      {
        id: "active-accounts",
        title: "Active Accounts",
        valueDisplay: "3 Accounts",
        description: "Healthy mix of secured and unsecured credit lines.",
        status: "positive",
        indicatorColor: "#16A34A",
        iconName: "wallet-outline",
      },
      {
        id: "payment-history",
        title: "Payment History",
        valueDisplay: "100% On-Time",
        description: "No late payments recorded in the past 24 months.",
        status: "positive",
        indicatorColor: "#16A34A",
        iconName: "checkmark-done-circle-outline",
      },
      {
        id: "credit-utilisation",
        title: "Credit Utilisation",
        valueDisplay: "18% Utilised",
        description: "Kept well below the recommended 30% threshold.",
        status: "positive",
        indicatorColor: "#16A34A",
        iconName: "pie-chart-outline",
      },
      {
        id: "credit-age",
        title: "Oldest Account",
        valueDisplay: "4 Yrs 2 Mos",
        description: "Established credit history builds lender confidence.",
        status: "neutral",
        indicatorColor: "#2563EB",
        iconName: "time-outline",
      },
      {
        id: "enquiries",
        title: "Recent Enquiries",
        valueDisplay: "1 Enquiry",
        description: "Minimal inquiries in the last 6 months.",
        status: "positive",
        indicatorColor: "#16A34A",
        iconName: "search-outline",
      },
    ],
    fullReport: {
      bureauName: "TransUnion CIBIL",
      reportId: "TU-2026-88491",
      generatedDate: "15 Oct 2026",
      panMasked: "ABCDE****F",
      totalAccounts: 5,
      openAccounts: 3,
      closedAccounts: 2,
      totalEnquiriesLastYear: 1,
      accounts: [
        {
          accountType: "Credit Card",
          institutionMasked: "HDFC **** 4910",
          currentBalance: "₹12,450",
          status: "Active / Regular",
          sanctionedAmount: "₹1,50,000",
          openedDate: "Aug 2022",
        },
        {
          accountType: "Auto Loan",
          institutionMasked: "SBI **** 1120",
          currentBalance: "₹2,10,000",
          status: "Active / Regular",
          sanctionedAmount: "₹6,00,000",
          openedDate: "Jan 2023",
        },
        {
          accountType: "Consumer Loan",
          institutionMasked: "Bajaj **** 9081",
          currentBalance: "₹0",
          status: "Closed / Paid in full",
          sanctionedAmount: "₹45,000",
          openedDate: "Feb 2021",
        },
      ],
    },
  },

  firstTimeUser: {
    score: 720,
    minScore: 300,
    maxScore: 900,
    previousScore: null,
    scoreDelta: null,
    lastUpdatedDate: "17 Nov 2026",
    nextReportDate: "17 Dec 2026",
    isFirstTimeCheck: true,
    hasCreditHistory: true,
    fullReportAvailable: true,
    insights: [
      {
        id: "active-accounts",
        title: "Active Accounts",
        valueDisplay: "1 Account",
        description: "Maintain different credit accounts for a better score.",
        status: "neutral",
        indicatorColor: "#2563EB",
        iconName: "wallet-outline",
      },
      {
        id: "payment-history",
        title: "Payment History",
        valueDisplay: "100% On-Time",
        description: "All payments made on time since account opening.",
        status: "positive",
        indicatorColor: "#16A34A",
        iconName: "checkmark-done-circle-outline",
      },
    ],
  },

  noCreditHistory: {
    score: 0,
    minScore: 300,
    maxScore: 900,
    previousScore: null,
    scoreDelta: null,
    lastUpdatedDate: "17 Nov 2026",
    isFirstTimeCheck: true,
    hasCreditHistory: false,
    fullReportAvailable: false,
    insights: [],
  },

  reportUnavailable: {
    score: 685,
    minScore: 300,
    maxScore: 900,
    previousScore: 692,
    scoreDelta: -7,
    lastUpdatedDate: "10 Oct 2026",
    isFirstTimeCheck: false,
    hasCreditHistory: true,
    fullReportAvailable: false,
    insights: [
      {
        id: "active-accounts",
        title: "Active Accounts",
        valueDisplay: "2 Accounts",
        description: "Accounts active with ongoing repayments.",
        status: "neutral",
        indicatorColor: "#2563EB",
        iconName: "wallet-outline",
      },
    ],
  },
};

class CibilService {
  private activeFixtureKey = "successIncrease";

  public setFixtureForTesting(key: keyof typeof MOCK_FIXTURES) {
    if (MOCK_FIXTURES[key]) {
      this.activeFixtureKey = key;
    }
  }

  public async fetchCreditScore(options?: {
    simulateError?: boolean;
    fixture?: keyof typeof MOCK_FIXTURES;
  }): Promise<CibilScoreResponse> {
    // Artificial latency to mirror real bureau verification
    await new Promise((resolve) => setTimeout(resolve, 2200));

    if (options?.simulateError) {
      throw new Error("Unable to establish secure handshake with bureau provider. Please check your network and try again.");
    }

    const fixtureKey = options?.fixture || this.activeFixtureKey;
    const data = MOCK_FIXTURES[fixtureKey] || MOCK_FIXTURES.successIncrease;

    return JSON.parse(JSON.stringify(data));
  }
}

export const cibilService = new CibilService();
