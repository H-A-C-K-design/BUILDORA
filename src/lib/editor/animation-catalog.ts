import { ANIMATION_SPECS } from "./animations/animation-data.ts";
import { buildAnimationItem } from "./animations/animation-builders.ts";
import { UPLOADED_BUILDORA_ANIMATIONS } from "./animations/uploaded-registry.ts";
import {
  ANIMATION_CATEGORIES,
  type AnimationCategory,
  type AnimationEffectItem,
} from "./animations/types.ts";

export { ANIMATION_CATEGORIES, type AnimationCategory, type AnimationEffectItem };

export const ANIMATION_CATALOG: AnimationEffectItem[] = (() => {
  const seen = new Set<string>();
  return ANIMATION_SPECS.map((spec, idx) => {
    const uploaded = UPLOADED_BUILDORA_ANIMATIONS[idx] ?? {
      name: spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      category: "fade",
      className: `bld-${spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    };
    const key = spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const suffix = seen.has(key) ? String(spec.number) : "";
    seen.add(key);
    return buildAnimationItem(spec, uploaded, suffix);
  });
})();
