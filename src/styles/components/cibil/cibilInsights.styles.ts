import { StyleSheet } from "react-native";
import { Spacing, Typography, BorderRadius } from "@/shared/theme";

export const styles = StyleSheet.create({
  container: {
    marginTop: 22,
  },
  headerRow: {
    marginBottom: 12,
  },
  greetingTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  subHeading: {
    fontSize: 13,
    fontWeight: "500",
    color: "#64748B",
    marginTop: 2,
  },
  scrollTrack: {
    gap: 12,
    paddingRight: 20,
    paddingBottom: 4,
  },
  insightCard: {
    width: 230,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  indicatorStrip: {
    width: 5,
    height: "100%",
  },
  cardContent: {
    flex: 1,
    padding: 14,
    justifyContent: "space-between",
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  valueBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
  },
  valueBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },
  cardHeading: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 11.5,
    fontWeight: "500",
    color: "#64748B",
    lineHeight: 16,
  },
  cardFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 8,
    gap: 2,
  },
  learnMoreText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2563EB",
  },
});
