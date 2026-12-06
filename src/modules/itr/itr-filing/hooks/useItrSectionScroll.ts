import { useRef, useCallback, useEffect } from "react";
import type { ScrollView } from "react-native";
import { useITRStore } from "@/modules/itr/store/itrStore";

interface UseItrSectionScrollOptions {
  scrollViewRef: React.RefObject<ScrollView | null>;
  currentStep: number;
  setStep: (step: number) => void;
}

export function useItrSectionScroll({
  scrollViewRef,
  currentStep,
  setStep,
}: UseItrSectionScrollOptions) {
  const targetSectionRef = useRef<string | null>(null);
  const step1ContainerYRef = useRef<number | null>(null);
  const sectionRelativeYRef = useRef<Record<string, number | null>>({});
  const scrollAnimFrameRef = useRef<number | null>(null);

  // Single coordinator: only scrolls when BOTH container and target section are measured for this mount
  const dispatchTargetedScrollIfReady = useCallback(() => {
    // 1. Guard against stale step (must be on Step 1)
    if (useITRStore.getState().currentStep !== 0) return;

    // 2. Guard against missing or cancelled target
    const target = targetSectionRef.current;
    if (!target) return;

    // 3. BOTH measurements must be available from the current mount
    const containerY = step1ContainerYRef.current;
    const relativeY = sectionRelativeYRef.current[target];
    if (typeof containerY !== "number" || typeof relativeY !== "number") {
      return; // Still waiting for the other layout measurement
    }

    // 4. Cancel any previous animation frame
    if (scrollAnimFrameRef.current !== null) {
      cancelAnimationFrame(scrollAnimFrameRef.current);
      scrollAnimFrameRef.current = null;
    }

    // 5. Calculate final offset relative to KeyboardAwareScrollView content container
    const finalY = containerY + relativeY;

    // 6. Clear target BEFORE scheduling the animation frame to guarantee only ONE dispatch occurs
    targetSectionRef.current = null;

    scrollAnimFrameRef.current = requestAnimationFrame(() => {
      if (useITRStore.getState().currentStep === 0) {
        scrollViewRef.current?.scrollTo({
          y: Math.max(0, finalY - 16),
          animated: true,
        });
      }
      scrollAnimFrameRef.current = null;
    });
  }, [scrollViewRef]);

  const handleSectionLayout = useCallback(
    (section: string, relativeY: number) => {
      sectionRelativeYRef.current[section] = relativeY;
      dispatchTargetedScrollIfReady();
    },
    [dispatchTargetedScrollIfReady]
  );

  const handleStep1ContainerLayout = useCallback(
    (e: { nativeEvent: { layout: { y: number } } }) => {
      step1ContainerYRef.current = e.nativeEvent.layout.y;
      dispatchTargetedScrollIfReady();
    },
    [dispatchTargetedScrollIfReady]
  );

  const handleEditStep = useCallback(
    (stepIdx: number, section?: string) => {
      if (scrollAnimFrameRef.current !== null) {
        cancelAnimationFrame(scrollAnimFrameRef.current);
        scrollAnimFrameRef.current = null;
      }
      targetSectionRef.current = section || null;
      // Invalidate measurements for the incoming mount so stale cached numbers cannot be used
      if (stepIdx === 0 && section) {
        step1ContainerYRef.current = null;
        sectionRelativeYRef.current[section] = null;
      }
      setStep(stepIdx);
    },
    [setStep]
  );

  // Scroll to top on step transition unless a section-targeted navigation is pending
  useEffect(() => {
    if (targetSectionRef.current) {
      return;
    }
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });

    return () => {
      if (scrollAnimFrameRef.current !== null) {
        cancelAnimationFrame(scrollAnimFrameRef.current);
        scrollAnimFrameRef.current = null;
      }
    };
  }, [currentStep, scrollViewRef]);

  return {
    handleSectionLayout,
    handleStep1ContainerLayout,
    handleEditStep,
  };
}
