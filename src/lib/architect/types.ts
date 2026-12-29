export type ArchitectState =
  | "DISCOVERY"
  | "ANALYZING_PROMPT"
  | "AWAITING_ANSWERS"
  | "CREATING_PROJECT_PLAN"
  | "AWAITING_APPROVAL"
  | "GENERATING_FILES"
  | "INSTALLING_DEPENDENCIES"
  | "BUILDING_APPLICATION"
  | "RUNNING_TESTS"
  | "PREVIEW_READY"
  | "PAUSED"
  | "CANCELLED"
  | "FAILED"
  | "NEEDS_USER_INPUT";

export type ProjectCategory =
  | "Business website"
  | "Portfolio"
  | "E-commerce"
  | "SaaS application"
  | "Admin dashboard"
  | "Education platform"
  | "Social platform"
  | "Management system"
  | "Productivity application"
  | "Custom web application";

export type CompletenessStatus =
  | "Needs clarification"
  | "Ready for project planning"
  | "Ready for generation"
  | "Generation in progress"
  | "Validation required"
  | "Preview available";

export type QuestionInputType =
  | "single"
  | "multiple"
  | "text"
  | "number"
  | "yes_no"
  | "technology";

export interface QuestionOption {
  value: string;
  label: string;
  description?: string;
  recommended?: boolean;
}

export interface ClarificationQuestion {
  id: string;
  field: string;
  title: string;
  explanation: string;
  inputType: QuestionInputType;
  options: QuestionOption[];
  recommendedValue?: string | string[] | null;
  required: boolean;
  status: "pending" | "answered" | "skipped";
  answer?: string | string[] | number | boolean | null;
  batchId: string;
  createdAt: string;
}

export interface CatalogAssetRef {
  kind: "component" | "animation" | "template";
  id: string;
  name: string;
  category: string;
  fileName: string;
  exportName: string;
  bldClassName?: string;
  bldClasses?: string[];
  reason: string;
}

export interface ProjectRequirements {
  projectName: string;
  category: ProjectCategory;
  purpose: string;
  targetAudience: string;
  userRoles: string[];
  pages: string[];
  features: string[];
  frontendRequirements: string[];
  backendRequirements: string[];
  databasePreference: string;
  authRequired: boolean;
  integrations: string[];
  designPreferences: string;
  deploymentPreferences: string;
  securityRequirements: string[];
  selectedComponents: CatalogAssetRef[];
  selectedAnimations: CatalogAssetRef[];
  selectedMotionTemplates: CatalogAssetRef[];
  originalPrompt: string;
  confirmed: boolean;
  updatedAt: string;
}

export interface ProjectSpecificationPlan {
  overview: string;
  problemStatement: string;
  objectives: string[];
  targetAudience: string;
  userRoles: string[];
  pageStructure: string[];
  featureList: string[];
  frontendArchitecture: string;
  backendArchitecture: string;
  databaseSchema: string;
  apiEndpoints: string[];
  authWorkflow: string;
  externalIntegrations: string[];
  securityConsiderations: string[];
  testingStrategy: string;
  deploymentRequirements: string;
  recommendedComponents: CatalogAssetRef[];
  recommendedAnimations: CatalogAssetRef[];
  recommendedMotionTemplates: CatalogAssetRef[];
  filesToWrite: string[];
  isIncrementalModification: boolean;
  approved: boolean;
  approvedAt?: string | null;
  updatedAt: string;
}

export type StructuredMessageType =
  | "normal_message"
  | "clarification_questions"
  | "project_plan"
  | "generation_status"
  | "code_change"
  | "error"
  | "completion_summary";

export type PromptIntent =
  | "greenfield_simple"
  | "greenfield_complex"
  | "modification"
  | "security_audit";

export interface PromptAnalysisResult {
  intent: PromptIntent;
  state: ArchitectState;
  completenessStatus: CompletenessStatus;
  requirements: ProjectRequirements;
  questions: ClarificationQuestion[];
  plan: ProjectSpecificationPlan | null;
  message: string;
  autoApproveRecommended: boolean;
  catalogMatches: {
    components: CatalogAssetRef[];
    animations: CatalogAssetRef[];
    templates: CatalogAssetRef[];
  };
}
