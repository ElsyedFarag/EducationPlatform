import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "public"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Unused things are worth seeing but should not block work; an underscore prefix silences one on purpose.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
      "no-restricted-globals": ["error", { name: "confirm", message: "Use confirmDialog from @/components/Confirm." }],
      "no-restricted-properties": ["error", { object: "window", property: "confirm", message: "Use confirmDialog from @/components/Confirm." }],
    },
  },
  {
    // The only place allowed to fall back to the browser dialog.
    files: ["src/components/Confirm.tsx"],
    rules: { "no-restricted-properties": "off" },
  },
);
