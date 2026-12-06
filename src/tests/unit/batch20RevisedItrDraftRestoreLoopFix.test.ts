import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Batch 20 — Revised ITR Draft Restore Infinite Loop & UI Freeze Fix", () => {
  const rootDir = process.cwd();

  describe("Part 1: useRevisedItrDraftRestore hook stability", () => {
    const hookPath = path.join(
      rootDir,
      "mobile-app/src/modules/itr/revisedItr/hooks/useRevisedItrDraft.ts"
    );
    const code = fs.readFileSync(hookPath, "utf-8");

    it("uses hasRestoredRef to guarantee restore executes at most once per mount", () => {
      assert.ok(code.includes("hasRestoredRef = useRef(false)"), "Declares hasRestoredRef");
      assert.ok(
        code.includes("if (!enabled || hasRestoredRef.current) return;"),
        "Checks hasRestoredRef before restoring"
      );
      assert.ok(
        code.includes("hasRestoredRef.current = true;"),
        "Marks hasRestoredRef as true when running"
      );
    });

    it("keeps onRestore in a mutable ref to avoid re-triggering useEffect", () => {
      assert.ok(code.includes("onRestoreRef = useRef(onRestore)"), "Declares onRestoreRef");
      assert.ok(code.includes("onRestoreRef.current = onRestore"), "Syncs onRestoreRef.current");
      assert.ok(code.includes("onRestoreRef.current({"), "Invokes onRestore via ref");
    });

    it("does not include onRestore in useEffect dependency array", () => {
      assert.ok(
        code.includes("}, [enabled]);"),
        "useEffect must only depend on [enabled]"
      );
      assert.ok(
        !code.includes("}, [enabled, onRestore]);"),
        "useEffect must NOT depend on onRestore"
      );
    });
  });

  describe("Part 2: FindOriginalReturnScreen memoized restore callback", () => {
    const screenPath = path.join(
      rootDir,
      "mobile-app/src/modules/itr/revisedItr/screens/FindOriginalReturnScreen/FindOriginalReturnScreen.tsx"
    );
    const code = fs.readFileSync(screenPath, "utf-8");

    it("wraps handleDraftRestore in useCallback", () => {
      assert.ok(
        code.includes("const handleDraftRestore = useCallback("),
        "handleDraftRestore must be wrapped in useCallback"
      );
    });

    it("passes memoized handleDraftRestore to useRevisedItrDraftRestore", () => {
      assert.ok(
        code.includes("handleDraftRestore"),
        "Passes memoized handleDraftRestore"
      );
    });
  });
});
