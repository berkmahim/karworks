import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Pedantic for our copy — apostrophes/quotes in JSX text are fine.
      "react/no-unescaped-entities": "off",
      // The React Compiler rule flags the idiomatic SSR mount-guard
      // (`useEffect(() => setMounted(true), [])`, e.g. next-themes). That
      // one-time flag isn't a cascading-render hazard, so keep it as a
      // signal (warn) rather than a blocking error.
      "react-hooks/set-state-in-effect": "warn",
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
