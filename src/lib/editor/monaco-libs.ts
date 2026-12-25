import type * as MonacoEditor from "monaco-editor";
import { LUCIDE_ICON_EXPORTS_RAW } from "./lucide-icon-names.ts";

export interface WorkspaceLibraryFile {
  path: string;
  language?: string;
  content: string;
}

export interface ExtraLibEntry {
  filePath: string;
  content: string;
}

const KNOWN_BUILT_IN_MODULES = new Set([
  "react",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
  "react-dom",
  "react-dom/client",
  "lucide-react",
  "next/link",
  "next/image",
  "next/navigation",
  "next/head",
  "clsx",
  "tailwind-merge",
  "framer-motion",
  "recharts",
  "zod",
  "firebase/app",
  "firebase/auth",
  "firebase/firestore",
  "@supabase/supabase-js",
]);

const REACT_DTS = `
declare module "react" {
  export type Key = string | number | bigint;
  export type ReactNode =
    | ReactElement
    | string
    | number
    | bigint
    | boolean
    | Iterable<ReactNode>
    | null
    | undefined;

  export interface ReactElement<P = any, T extends string | JSXElementConstructor<any> = any> {
    type: T;
    props: P;
    key: Key | null;
  }

  export type JSXElementConstructor<P> =
    | ((props: P) => ReactNode)
    | (new (props: P) => any);

  export type FC<P = {}> = FunctionComponent<P>;
  export interface FunctionComponent<P = {}> {
    (props: P, context?: any): ReactNode;
    displayName?: string;
  }
  export type ComponentType<P = {}> = FunctionComponent<P>;
  export type PropsWithChildren<P = unknown> = P & { children?: ReactNode };
  export type ComponentProps<T extends keyof JSX.IntrinsicElements | JSXElementConstructor<any>> =
    T extends JSXElementConstructor<infer P> ? P : Record<string, any>;

  export interface CSSProperties {
    [key: string]: string | number | undefined;
  }

  export interface RefObject<T> {
    current: T | null;
  }
  export interface MutableRefObject<T> {
    current: T;
  }
  export type Ref<T> = ((instance: T | null) => void) | RefObject<T> | null;

  export type SetStateAction<S> = S | ((prevState: S) => S);
  export type Dispatch<A> = (value: A) => void;

  export interface SyntheticEvent<T = Element, E = Event> {
    currentTarget: T;
    target: EventTarget & T;
    nativeEvent: E;
    preventDefault(): void;
    stopPropagation(): void;
    persist(): void;
  }
  export type ChangeEvent<T = Element> = SyntheticEvent<T> & {
    target: EventTarget & T;
  };
  export type FormEvent<T = Element> = SyntheticEvent<T>;
  export type FocusEvent<T = Element> = SyntheticEvent<T>;
  export type MouseEvent<T = Element> = SyntheticEvent<T> & {
    clientX: number;
    clientY: number;
    button: number;
  };
  export type KeyboardEvent<T = Element> = SyntheticEvent<T> & {
    key: string;
    code: string;
    shiftKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
  };
  export type TouchEvent<T = Element> = SyntheticEvent<T>;
  export type DragEvent<T = Element> = MouseEvent<T> & { dataTransfer: DataTransfer };

  export interface HTMLAttributes<T = HTMLElement> {
    id?: string;
    className?: string;
    style?: CSSProperties;
    title?: string;
    role?: string;
    tabIndex?: number;
    hidden?: boolean;
    children?: ReactNode;
    key?: Key | null;
    ref?: Ref<T>;
    onClick?: (e: MouseEvent<T>) => void;
    onDoubleClick?: (e: MouseEvent<T>) => void;
    onMouseEnter?: (e: MouseEvent<T>) => void;
    onMouseLeave?: (e: MouseEvent<T>) => void;
    onChange?: (e: ChangeEvent<T>) => void;
    onInput?: (e: FormEvent<T>) => void;
    onSubmit?: (e: FormEvent<T>) => void;
    onFocus?: (e: FocusEvent<T>) => void;
    onBlur?: (e: FocusEvent<T>) => void;
    onKeyDown?: (e: KeyboardEvent<T>) => void;
    onKeyUp?: (e: KeyboardEvent<T>) => void;
    dangerouslySetInnerHTML?: { __html: string };
    [key: string]: any;
  }

  export type ButtonHTMLAttributes<T = HTMLButtonElement> = HTMLAttributes<T> & {
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    name?: string;
    value?: string;
  };
  export type InputHTMLAttributes<T = HTMLInputElement> = HTMLAttributes<T> & {
    type?: string;
    value?: string | number | readonly string[];
    defaultValue?: string | number | readonly string[];
    checked?: boolean;
    defaultChecked?: boolean;
    placeholder?: string;
    disabled?: boolean;
    readOnly?: boolean;
    required?: boolean;
    min?: string | number;
    max?: string | number;
    step?: string | number;
    accept?: string;
    multiple?: boolean;
    name?: string;
    autoFocus?: boolean;
    autoComplete?: string;
  };
  export type TextareaHTMLAttributes<T = HTMLTextAreaElement> = HTMLAttributes<T> & {
    value?: string | number | readonly string[];
    defaultValue?: string;
    placeholder?: string;
    rows?: number;
    cols?: number;
    disabled?: boolean;
    required?: boolean;
    name?: string;
  };
  export type SelectHTMLAttributes<T = HTMLSelectElement> = HTMLAttributes<T> & {
    value?: string | number | readonly string[];
    defaultValue?: string | number | readonly string[];
    disabled?: boolean;
    multiple?: boolean;
    name?: string;
    required?: boolean;
  };
  export type AnchorHTMLAttributes<T = HTMLAnchorElement> = HTMLAttributes<T> & {
    href?: string;
    target?: string;
    rel?: string;
    download?: any;
  };
  export type ImgHTMLAttributes<T = HTMLImageElement> = HTMLAttributes<T> & {
    src?: string;
    alt?: string;
    width?: number | string;
    height?: number | string;
    loading?: "eager" | "lazy";
  };
  export type SVGProps<T = SVGSVGElement> = HTMLAttributes<T> & {
    viewBox?: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: number | string;
    strokeLinecap?: "butt" | "round" | "square" | "inherit";
    strokeLinejoin?: "miter" | "round" | "bevel" | "inherit";
    width?: number | string;
    height?: number | string;
    xmlns?: string;
    d?: string;
    cx?: number | string;
    cy?: number | string;
    r?: number | string;
    x?: number | string;
    y?: number | string;
    x1?: number | string;
    y1?: number | string;
    x2?: number | string;
    y2?: number | string;
    points?: string;
  };
  export type SVGAttributes<T = SVGSVGElement> = SVGProps<T>;

  export function useState<S>(initialState: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
  export function useEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useRef<T>(initialValue: T): MutableRefObject<T>;
  export function useRef<T>(initialValue: T | null): RefObject<T>;
  export function useRef<T = undefined>(): MutableRefObject<T | undefined>;
  export function useMemo<T>(factory: () => T, deps: readonly any[] | undefined): T;
  export function useCallback<T extends Function>(callback: T, deps: readonly any[]): T;
  export function useContext<T>(context: Context<T>): T;
  export function useReducer<R extends (prevState: any, action: any) => any>(
    reducer: R,
    initialState: any,
    initializer?: any
  ): [any, Dispatch<any>];
  export function useId(): string;
  export function useTransition(): [boolean, (callback: () => void) => void];
  export function useDeferredValue<T>(value: T): T;
  export function useSyncExternalStore<T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T
  ): T;
  export function useImperativeHandle<T, R extends T>(
    ref: Ref<T> | undefined,
    init: () => R,
    deps?: readonly any[]
  ): void;

  export interface Context<T> {
    Provider: FC<{ value: T; children?: ReactNode }>;
    Consumer: FC<{ children: (value: T) => ReactNode }>;
    displayName?: string;
  }
  export function createContext<T>(defaultValue: T): Context<T>;
  export function createElement(type: any, props?: any, ...children: any[]): ReactElement;
  export function cloneElement(element: ReactElement, props?: any, ...children: any[]): ReactElement;
  export function isValidElement(object: unknown): object is ReactElement;
  export function forwardRef<T, P = {}>(
    render: (props: P, ref: Ref<T>) => ReactNode
  ): FC<P & { ref?: Ref<T> }>;
  export function memo<P extends object>(
    Component: FC<P>,
    propsAreEqual?: (prevProps: Readonly<P>, nextProps: Readonly<P>) => boolean
  ): FC<P>;
  export function lazy<T extends ComponentType<any>>(
    factory: () => Promise<{ default: T }>
  ): T;

  export const Fragment: FC<{ children?: ReactNode; key?: Key | null }>;
  export const Suspense: FC<{ fallback?: ReactNode; children?: ReactNode }>;
  export const StrictMode: FC<{ children?: ReactNode }>;

  const React: {
    useState: typeof useState;
    useEffect: typeof useEffect;
    useLayoutEffect: typeof useLayoutEffect;
    useRef: typeof useRef;
    useMemo: typeof useMemo;
    useCallback: typeof useCallback;
    useContext: typeof useContext;
    useReducer: typeof useReducer;
    useId: typeof useId;
    useTransition: typeof useTransition;
    useDeferredValue: typeof useDeferredValue;
    useSyncExternalStore: typeof useSyncExternalStore;
    createContext: typeof createContext;
    createElement: typeof createElement;
    cloneElement: typeof cloneElement;
    isValidElement: typeof isValidElement;
    forwardRef: typeof forwardRef;
    memo: typeof memo;
    lazy: typeof lazy;
    Fragment: typeof Fragment;
    Suspense: typeof Suspense;
    StrictMode: typeof StrictMode;
  };
  export default React;

  export namespace JSX {
    export type Element = ReactNode;
    export interface IntrinsicElements {
      a: AnchorHTMLAttributes<HTMLAnchorElement>;
      button: ButtonHTMLAttributes<HTMLButtonElement>;
      form: HTMLAttributes<HTMLFormElement>;
      img: ImgHTMLAttributes<HTMLImageElement>;
      input: InputHTMLAttributes<HTMLInputElement>;
      select: SelectHTMLAttributes<HTMLSelectElement>;
      textarea: TextareaHTMLAttributes<HTMLTextAreaElement>;
      svg: SVGProps<SVGSVGElement>;
      path: SVGProps<SVGPathElement>;
      circle: SVGProps<SVGCircleElement>;
      rect: SVGProps<SVGRectElement>;
      line: SVGProps<SVGLineElement>;
      [elemName: string]: HTMLAttributes<any>;
    }
  }
}

declare module "react/jsx-runtime" {
  import type { ReactNode, ReactElement, JSX as ReactJSX } from "react";
  export namespace JSX {
    export type Element = ReactNode;
    export type IntrinsicElements = ReactJSX.IntrinsicElements;
  }
  export function jsx(type: any, props: any, key?: any): ReactElement;
  export function jsxs(type: any, props: any, key?: any): ReactElement;
  export const Fragment: (props: { children?: ReactNode }) => ReactNode;
}

declare module "react/jsx-dev-runtime" {
  export * from "react/jsx-runtime";
}

declare global {
  namespace JSX {
    import type { ReactNode, JSX as ReactJSX } from "react";
    type Element = ReactNode;
    type IntrinsicElements = ReactJSX.IntrinsicElements;
  }
}
`;

const REACT_DOM_DTS = `
declare module "react-dom" {
  import type { ReactNode } from "react";
  export function createPortal(children: ReactNode, container: Element | DocumentFragment): any;
  export function flushSync<R>(fn: () => R): R;
}

declare module "react-dom/client" {
  import type { ReactNode } from "react";
  export interface Root {
    render(children: ReactNode): void;
    unmount(): void;
  }
  export function createRoot(container: Element | DocumentFragment): Root;
  export function hydrateRoot(container: Element | DocumentFragment, initialChildren: ReactNode): Root;
}
`;

function buildLucideDts(): string {
  const iconNames = LUCIDE_ICON_EXPORTS_RAW.trim().split(/\s+/).filter(Boolean);
  const exportsBlock = iconNames.map((name) => `  export const ${name}: LucideIcon;`).join("\n");
  return `
declare module "lucide-react" {
  import type { ReactElement, SVGProps } from "react";
  export interface LucideProps extends SVGProps<SVGSVGElement> {
    size?: string | number;
    strokeWidth?: string | number;
    absoluteStrokeWidth?: boolean;
  }
  export type LucideIcon = (props: LucideProps) => ReactElement | null;
  export const Icon: LucideIcon;
  export function createLucideIcon(iconName: string, iconNode: any[]): LucideIcon;
${exportsBlock}
}
`;
}

const COMMON_PACKAGES_DTS = `
declare module "next/link" {
  import type { AnchorHTMLAttributes, FC } from "react";
  const Link: FC<AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }>;
  export default Link;
}

declare module "next/image" {
  import type { ImgHTMLAttributes, FC } from "react";
  const Image: FC<ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string; fill?: boolean; priority?: boolean }>;
  export default Image;
}

declare module "next/navigation" {
  export function useRouter(): {
    push(href: string): void;
    replace(href: string): void;
    back(): void;
    refresh(): void;
  };
  export function usePathname(): string;
  export function useSearchParams(): URLSearchParams;
  export function useParams<T = Record<string, string>>(): T;
  export function redirect(url: string): never;
}

declare module "next/head" {
  import type { ReactNode, FC } from "react";
  const Head: FC<{ children?: ReactNode }>;
  export default Head;
}

declare module "clsx" {
  export function clsx(...inputs: any[]): string;
  export default clsx;
}

declare module "tailwind-merge" {
  export function twMerge(...classLists: any[]): string;
}

declare module "framer-motion" {
  import type { FC, HTMLAttributes } from "react";
  type MotionProps = HTMLAttributes<any> & {
    initial?: any;
    animate?: any;
    exit?: any;
    transition?: any;
    variants?: any;
    whileHover?: any;
    whileTap?: any;
    whileInView?: any;
    viewport?: any;
  };
  export const motion: Record<string, FC<MotionProps>>;
  export const AnimatePresence: FC<{ children?: any; mode?: string }>;
  export function useInView(ref: any, options?: any): boolean;
  export function useScroll(options?: any): { scrollY: any; scrollYProgress: any };
  export function useTransform(value: any, inputRange: number[], outputRange: any[]): any;
}

declare module "recharts" {
  import type { FC } from "react";
  const AnyChart: FC<any>;
  export const ResponsiveContainer: FC<any>;
  export const AreaChart: FC<any>;
  export const Area: FC<any>;
  export const BarChart: FC<any>;
  export const Bar: FC<any>;
  export const LineChart: FC<any>;
  export const Line: FC<any>;
  export const PieChart: FC<any>;
  export const Pie: FC<any>;
  export const Cell: FC<any>;
  export const XAxis: FC<any>;
  export const YAxis: FC<any>;
  export const CartesianGrid: FC<any>;
  export const Tooltip: FC<any>;
  export const Legend: FC<any>;
  export default AnyChart;
}

declare module "zod" {
  export const z: any;
  export default z;
}

declare module "@supabase/supabase-js" {
  export function createClient(url: string, key: string, options?: any): any;
}

declare module "firebase/app" {
  export function initializeApp(config: any): any;
  export function getApps(): any[];
}

declare module "firebase/auth" {
  export function getAuth(app?: any): any;
}

declare module "firebase/firestore" {
  export function getFirestore(app?: any): any;
}

declare module "*.css" {}
declare module "*.scss" {}
declare module "*.sass" {}
declare module "*.svg" {
  const src: string;
  export default src;
}
declare module "*.png" {
  const src: string;
  export default src;
}
declare module "*.jpg" {
  const src: string;
  export default src;
}
declare module "*.webp" {
  const src: string;
  export default src;
}
declare module "*.json" {
  const data: any;
  export default data;
}
`;

let cachedBaseLibs: ExtraLibEntry[] | null = null;

export function buildBaseMonacoExtraLibs(): ExtraLibEntry[] {
  if (cachedBaseLibs) return cachedBaseLibs;
  cachedBaseLibs = [
    { filePath: "file:///node_modules/@types/react/index.d.ts", content: REACT_DTS },
    { filePath: "file:///node_modules/@types/react-dom/index.d.ts", content: REACT_DOM_DTS },
    { filePath: "file:///node_modules/lucide-react/index.d.ts", content: buildLucideDts() },
    { filePath: "file:///node_modules/@buildora/common-packages.d.ts", content: COMMON_PACKAGES_DTS },
  ];
  return cachedBaseLibs;
}

export function collectExtraPackageDeclarations(files: WorkspaceLibraryFile[]): ExtraLibEntry | null {
  const discovered = new Set<string>();
  const importRe = /\bfrom\s*["']([^"'.][^"']*)["']|import\s*\(\s*["']([^"'.][^"']*)["']\s*\)/g;

  for (const f of files) {
    if (!/\.(tsx|ts|jsx|js)$/i.test(f.path)) continue;
    importRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(f.content)) !== null) {
      const spec = (m[1] || m[2] || "").trim();
      if (
        !spec ||
        spec.startsWith("@/") ||
        spec.startsWith("http://") ||
        spec.startsWith("https://") ||
        KNOWN_BUILT_IN_MODULES.has(spec) ||
        !/^[a-z0-9@][a-z0-9._/-]*$/i.test(spec)
      ) {
        continue;
      }
      discovered.add(spec);
    }
  }

  if (discovered.size === 0) return null;
  const content = Array.from(discovered)
    .sort()
    .map(
      (pkg) =>
        `declare module ${JSON.stringify(pkg)} {\n  const mod: any;\n  export default mod;\n}`
    )
    .join("\n\n");

  return {
    filePath: "file:///node_modules/@buildora/detected-esm-packages.d.ts",
    content,
  };
}

export function toMonacoModelPath(filePath?: string | null): string | undefined {
  const clean = (filePath ?? "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!clean) return undefined;
  return `file:///${clean}`;
}

export function getMonacoLanguage(filePath?: string | null, fallbackLanguage?: string): string {
  const clean = (filePath ?? "").toLowerCase();
  if (clean.endsWith(".tsx") || clean.endsWith(".ts")) return "typescript";
  if (clean.endsWith(".jsx") || clean.endsWith(".js") || clean.endsWith(".mjs")) return "javascript";
  if (clean.endsWith(".css")) return "css";
  if (clean.endsWith(".html") || clean.endsWith(".htm")) return "html";
  if (clean.endsWith(".json")) return "json";
  if (clean.endsWith(".sql") || clean.endsWith(".rules")) return "sql";
  if (clean.endsWith(".py")) return "python";
  if (clean.endsWith(".md")) return "markdown";
  return fallbackLanguage || "typescript";
}

export function configureMonacoDefaults(monaco: typeof MonacoEditor): void {
  const ts = monaco.languages.typescript;
  const sharedCompilerOptions: MonacoEditor.languages.typescript.CompilerOptions = {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    jsx: ts.JsxEmit.ReactJSX,
    allowJs: true,
    allowSyntheticDefaultImports: true,
    esModuleInterop: true,
    isolatedModules: true,
    strict: false,
    noImplicitAny: false,
    strictNullChecks: false,
    noEmit: true,
    skipLibCheck: true,
    allowNonTsExtensions: true,
    baseUrl: "file:///",
    paths: {
      "@/*": ["src/*", "*"],
    },
  };

  ts.typescriptDefaults.setCompilerOptions(sharedCompilerOptions);
  ts.javascriptDefaults.setCompilerOptions(sharedCompilerOptions);

  ts.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: true,
  });

  ts.typescriptDefaults.setEagerModelSync(true);
  ts.javascriptDefaults.setEagerModelSync(true);
}

export function syncMonacoWorkspaceLibs(
  monaco: typeof MonacoEditor,
  files: WorkspaceLibraryFile[],
  activeFilePath?: string | null
): void {
  const libs: ExtraLibEntry[] = [...buildBaseMonacoExtraLibs()];
  const activeClean = (activeFilePath ?? "").replace(/\\/g, "/").replace(/^\/+/, "");

  for (const f of files) {
    const clean = f.path.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!/\.(tsx|ts|jsx|js|d\.ts)$/i.test(clean)) continue;
    if (clean === activeClean) continue;
    libs.push({
      filePath: `file:///${clean}`,
      content: f.content,
    });
  }

  const detectedPkgs = collectExtraPackageDeclarations(files);
  if (detectedPkgs) {
    libs.push(detectedPkgs);
  }

  monaco.languages.typescript.typescriptDefaults.setExtraLibs(libs);
  monaco.languages.typescript.javascriptDefaults.setExtraLibs(libs);
}
