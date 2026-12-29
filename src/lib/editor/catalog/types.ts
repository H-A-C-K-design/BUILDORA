export type ComponentCategory =
  | "All"
  | "Navigation Bar Components"
  | "Sidebar Components"
  | "Menu Components"
  | "Navigation Indicators"
  | "Tab Components"
  | "Page Transition Components"
  | "Navigation Animation Components"
  | "Button Components"
  | "Header Components"
  | "Footer Components"
  | "Search Navigation Components"
  | "Dashboard Navigation"
  | "Navigation Interaction Components"
  | "Layout Editing Components"
  | "Page Editing Components"
  | "Website Customization Components"
  | "Advanced UI Components"
  | "Dashboard Utility Components"
  | "Advanced Navigation Effects"
  | "Advanced Editing & Developer Components";

export type ExactComponentCategory = Exclude<ComponentCategory, "All">;

export interface CatalogComponentSpec {
  number: number;
  name: string;
  category: ExactComponentCategory;
  description: string;
  tags: string[];
  variant: string;
}

export interface CatalogComponentItem extends CatalogComponentSpec {
  id: string;
  fileName: string;
  exportName: string;
  code: string;
}

export const COMPONENT_CATEGORIES: ComponentCategory[] = [
  "All",
  "Navigation Bar Components",
  "Sidebar Components",
  "Menu Components",
  "Navigation Indicators",
  "Tab Components",
  "Page Transition Components",
  "Navigation Animation Components",
  "Button Components",
  "Header Components",
  "Footer Components",
  "Search Navigation Components",
  "Dashboard Navigation",
  "Navigation Interaction Components",
  "Layout Editing Components",
  "Page Editing Components",
  "Website Customization Components",
  "Advanced UI Components",
  "Dashboard Utility Components",
  "Advanced Navigation Effects",
  "Advanced Editing & Developer Components",
];
