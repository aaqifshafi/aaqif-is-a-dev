import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // No square corners (DESIGN.md › Layout › "Nothing is square-cornered"). Only the
  // underline-only fields may use rounded-none; a prefixed variant like
  // `*:[img]:rounded-none` on a child is not matched.
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/components/ui/input-group.tsx", "src/components/ui/textarea.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/(^|\\s)rounded-none(\\s|$)/]",
          message:
            "No square corners: use the radius scale (DESIGN.md › Layout). rounded-none is only for underline-only fields.",
        },
      ],
    },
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
