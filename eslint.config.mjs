import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// DESIGN.md checks. They all go through `no-restricted-syntax`, and a file keeps
// only the selectors of the last block that matches it, so each block below
// lists every check for the files it covers.

// No square corners (DESIGN.md › Layout › "Nothing is square-cornered"). Only the
// underline-only fields may use rounded-none; a prefixed variant like
// `*:[img]:rounded-none` on a child is not matched.
const noSquareCorners = {
  selector: "Literal[value=/(^|\\s)rounded-none(\\s|$)/]",
  message:
    "No square corners: use the radius scale (DESIGN.md › Layout). rounded-none is only for underline-only fields.",
};

// No em dashes in copy (DESIGN.md › Anti-patterns): strings, template text and JSX
// text. Comments aren't copy and aren't checked. U+2014 is written as an escape so
// this file can't trip its own check.
const emDash = "\\u2014";
const noEmDashMessage =
  "No em dashes in copy (DESIGN.md › Anti-patterns): use a colon, comma, full stop or parentheses.";
const noEmDash = [
  { selector: `Literal[value=/${emDash}/]`, message: noEmDashMessage },
  { selector: `TemplateElement[value.cooked=/${emDash}/]`, message: noEmDashMessage },
  { selector: `JSXText[value=/${emDash}/]`, message: noEmDashMessage },
];

// Copying goes through useCopy, so the dock island confirms it
// (DESIGN.md › Signature features › "One component per job").
const copyThroughUseCopy = {
  selector: "MemberExpression[property.name='clipboard']",
  message:
    "Copy through useCopy (src/hooks/use-copy.ts) with a status, so the dock island confirms it (DESIGN.md › One component per job).",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...noEmDash, copyThroughUseCopy] },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/components/ui/input-group.tsx", "src/components/ui/textarea.tsx"],
    rules: { "no-restricted-syntax": ["error", noSquareCorners, ...noEmDash, copyThroughUseCopy] },
  },
  {
    files: ["src/hooks/use-copy.ts"],
    rules: { "no-restricted-syntax": ["error", ...noEmDash] },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
