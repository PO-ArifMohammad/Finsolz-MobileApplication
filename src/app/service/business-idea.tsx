import React from "react";
import { IdeaApplicationScreen } from "@/modules/ideaApplications/IdeaApplicationScreen";
import { BUSINESS_IDEA_CONFIG } from "@/modules/ideaApplications/config";

export default function BusinessIdeaRoute() {
  return <IdeaApplicationScreen config={BUSINESS_IDEA_CONFIG} />;
}
