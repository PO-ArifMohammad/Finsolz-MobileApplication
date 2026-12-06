import React from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CibilInsightMetric } from "@/types/cibil.types";
import { styles } from "@/styles/components/cibil/cibilInsights.styles";

interface CibilInsightsSectionProps {
  userName: string;
  insights: CibilInsightMetric[];
  onSelectInsight?: (insight: CibilInsightMetric) => void;
}

export function CibilInsightsSection({
  userName,
  insights,
  onSelectInsight,
}: CibilInsightsSectionProps) {
  if (!insights || insights.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Personalized Greeting Header */}
      <View style={styles.headerRow}>
        <Text style={styles.greetingTitle}>Hi {userName}!</Text>
        <Text style={styles.subHeading}>Here's what's affecting your score</Text>
      </View>

      {/* Horizontally Scrollable Cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollTrack}
      >
        {insights.map((item, index) => (
          <Animated.View
            key={item.id}
            entering={FadeInRight.delay(index * 120).duration(450)}
          >
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => onSelectInsight && onSelectInsight(item)}
              style={styles.insightCard}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}: ${item.valueDisplay}`}
            >
              {/* Colored Vertical Indicator on Left */}
              <View
                style={[
                  styles.indicatorStrip,
                  { backgroundColor: item.indicatorColor || "#2563EB" },
                ]}
              />

              <View style={styles.cardContent}>
                {/* Top Row: Icon + Value Badge */}
                <View style={styles.cardTopRow}>
                  <View style={styles.iconBox}>
                    <Ionicons
                      name={(item.iconName as any) || "stats-chart-outline"}
                      size={18}
                      color="#0F172A"
                    />
                  </View>
                  <View style={styles.valueBadge}>
                    <Text style={styles.valueBadgeText}>{item.valueDisplay}</Text>
                  </View>
                </View>

                {/* Content */}
                <View>
                  <Text style={styles.cardHeading}>{item.title}</Text>
                  <Text style={styles.cardDescription} numberOfLines={2}>
                    {item.description}
                  </Text>
                </View>

                {/* Footer Drilldown */}
                <View style={styles.cardFooterRow}>
                  <Text style={styles.learnMoreText}>Details</Text>
                  <Ionicons name="chevron-forward" size={14} color="#2563EB" />
                </View>
              </View>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}
