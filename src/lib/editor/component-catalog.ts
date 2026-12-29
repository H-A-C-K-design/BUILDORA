import { CATALOG_SPECS } from "./catalog/catalog-data.ts";
import { buildCatalogComponent } from "./catalog/builders.ts";
import {
  COMPONENT_CATEGORIES,
  type CatalogComponentItem,
  type ComponentCategory,
} from "./catalog/types.ts";

export { COMPONENT_CATEGORIES, type CatalogComponentItem, type ComponentCategory };

export const COMPONENT_CATALOG: CatalogComponentItem[] =
  CATALOG_SPECS.map(buildCatalogComponent);
