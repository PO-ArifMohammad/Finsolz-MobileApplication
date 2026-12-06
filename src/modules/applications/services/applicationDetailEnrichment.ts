import type { Application } from "@/types/domain";

/** Session RAM cache holding live `/api/v1/my-applications` items (never AsyncStorage). */
const liveBackendCache = new Map<string, Application>();

export function getInMemoryBackendApplication(appId: string): Application | null {
  const key = String(appId || "").trim().toLowerCase();
  return key ? liveBackendCache.get(key) || null : null;
}

export function clearBackendApplicationCache(): void {
  liveBackendCache.clear();
}

const rememberInMemory = (app: Application): Application => {
  const idKey = String(app.id || "").trim().toLowerCase();
  if (idKey) liveBackendCache.set(idKey, app);
  const formId = String(app.formData?.applicationId || "").trim().toLowerCase();
  if (formId) liveBackendCache.set(formId, app);
  return app;
};

/**
 * Caches and returns the summary application directly from `/api/v1/my-applications/{customerId}`
 * without issuing additional per-module database queries (strictly id, service, submissionDate, status).
 */
export async function enrichApplicationDetails(app: Application): Promise<Application> {
  if (!app || app.status === "Draft" || app.formData?.isDraft) {
    return app;
  }
  return rememberInMemory(app);
}

/**
 * Stores live backend `/api/v1/my-applications` records in session memory for instant opening
 * without issuing additional per-module queries.
 */
export async function enrichApplicationsList(apps: Application[]): Promise<Application[]> {
  if (!Array.isArray(apps) || apps.length === 0) return [];
  return apps.map((app) =>
    !app || app.status === "Draft" || app.formData?.isDraft ? app : rememberInMemory(app),
  );
}
