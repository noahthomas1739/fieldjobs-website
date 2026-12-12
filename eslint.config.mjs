import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  { ignores: [".next/**", "out/**", "dist/**", "build/**", "coverage/**", "tmp/**", "temp/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals"),
  {
    files: ["app/**/*.js", "components/**/*.js", "lib/**/*.js", "scripts/**/*.js"],
    rules: { "no-undef": "error", "no-const-assign": "error" },
  },
  {
    files: ["app/**/*.js", "components/**/*.js", "lib/**/*.js"],
    rules: { "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }] },
  },
  {
    rules: {
      "react/no-unescaped-entities": "off",
      "react-hooks/exhaustive-deps": "off",
      "prefer-const": "off",
      "@next/next/no-img-element": "off"
    }
  }
];

export default eslintConfig;
