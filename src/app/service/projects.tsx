import React from "react";
import { IdeaApplicationScreen } from "@/modules/ideaApplications/IdeaApplicationScreen";
import { PROJECTS_CONFIG } from "@/modules/ideaApplications/config";

export default function ProjectsRoute() {
  return <IdeaApplicationScreen config={PROJECTS_CONFIG} />;
}
