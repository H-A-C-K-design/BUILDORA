export type AnimationCategory =
  | "All"
  | "Fade Animations"
  | "Slide Animations"
  | "Zoom Animations"
  | "Bounce Animations"
  | "Rotation Animations"
  | "Flip Animations"
  | "Text Animations"
  | "Button Animations"
  | "Navigation Animations"
  | "Page Transition Animations"
  | "Card Animations"
  | "Loading Animations"
  | "Background Animations"
  | "3D Animations"
  | "Hover Animations"
  | "Scroll Animations"
  | "Image Animations"
  | "Icon Animations"
  | "Form Animations"
  | "Modal & Popup Animations"
  | "Creative & Experimental Animations"
  | "Micro-Interactions"
  | "Dashboard Animations"
  | "Advanced Motion Effects"
  | "Special Website Effects";

export type ExactAnimationCategory = Exclude<AnimationCategory, "All">;

export interface AnimationEffectSpec {
  number: number;
  name: string;
  category: ExactAnimationCategory;
  animKey: string;
  durationMs: number;
  easing: string;
  description: string;
}

export interface AnimationEffectItem extends AnimationEffectSpec {
  id: string;
  exportName: string;
  fileName: string;
  bldName: string;
  bldCategory: string;
  bldClassName: string;
  tags: string[];
  code: string;
  exampleCode: string;
}

export const ANIMATION_CATEGORIES: AnimationCategory[] = [
  "All",
  "Fade Animations",
  "Slide Animations",
  "Zoom Animations",
  "Bounce Animations",
  "Rotation Animations",
  "Flip Animations",
  "Text Animations",
  "Button Animations",
  "Navigation Animations",
  "Page Transition Animations",
  "Card Animations",
  "Loading Animations",
  "Background Animations",
  "3D Animations",
  "Hover Animations",
  "Scroll Animations",
  "Image Animations",
  "Icon Animations",
  "Form Animations",
  "Modal & Popup Animations",
  "Creative & Experimental Animations",
  "Micro-Interactions",
  "Dashboard Animations",
  "Advanced Motion Effects",
  "Special Website Effects",
];
