import React, { createContext, useCallback, useContext, useMemo, useRef } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

/**
 * Scrolls a form to its first invalid field.
 *
 * Wrap each field in `<ErrorAnchor name="errorKey">` (the same key the validator reports the
 * error under), give the screen `useFormErrorScroll()`, put `scrollRef` on its scroll view and
 * wrap the form in `<FormErrorScrollProvider>`. After a failed Continue, call
 * `scrollToFirstError(errors)`: the field that sits highest on screen among those with an error
 * is scrolled into view, whatever order the validator reported them in.
 */

type AnchorRegistry = Map<string, View>;

interface FormErrorScrollContextValue {
  register: (name: string, node: View | null) => void;
}

const FormErrorScrollContext = createContext<FormErrorScrollContextValue | null>(null);

const TOP_MARGIN = 16;
/** Lets the error texts that were just rendered settle before the positions are measured. */
const MEASURE_DELAY_MS = 60;

export function useFormErrorScroll() {
  const scrollRef = useRef<any>(null);
  const anchors = useRef<AnchorRegistry>(new Map());

  const register = useCallback((name: string, node: View | null) => {
    if (node) anchors.current.set(name, node);
    else anchors.current.delete(name);
  }, []);

  const contextValue = useMemo(() => ({ register }), [register]);

  const scrollToFirstError = useCallback((errors: Record<string, unknown>) => {
    setTimeout(() => {
      const scrollView = scrollRef.current;
      const content = scrollView?.getInnerViewRef?.();
      if (!scrollView || !content) return;

      const names = Object.keys(errors).filter((key) => errors[key] && anchors.current.has(key));
      if (names.length === 0) return;

      let remaining = names.length;
      let topmost: number | null = null;
      const finish = () => {
        remaining -= 1;
        if (remaining === 0 && topmost !== null) {
          scrollView.scrollTo({ y: Math.max(0, topmost - TOP_MARGIN), animated: true });
        }
      };

      names.forEach((name) => {
        const node = anchors.current.get(name) as any;
        node.measureLayout(
          content,
          (_x: number, y: number) => {
            if (topmost === null || y < topmost) topmost = y;
            finish();
          },
          finish
        );
      });
    }, MEASURE_DELAY_MS);
  }, []);

  return { scrollRef, scrollToFirstError, contextValue };
}

export function FormErrorScrollProvider({
  value,
  children,
}: {
  value: FormErrorScrollContextValue;
  children: React.ReactNode;
}) {
  return <FormErrorScrollContext.Provider value={value}>{children}</FormErrorScrollContext.Provider>;
}

interface ErrorAnchorProps {
  /** The error key of the field inside (as in the validator's errors object). */
  name: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** A plain View that lets `scrollToFirstError` find the field. Outside a provider it is just a View. */
export function ErrorAnchor({ name, style, children }: ErrorAnchorProps) {
  const context = useContext(FormErrorScrollContext);
  const setRef = useCallback(
    (node: any) => {
      context?.register(name, node);
    },
    [context, name]
  );
  return (
    <View ref={setRef} collapsable={false} style={style}>
      {children}
    </View>
  );
}
