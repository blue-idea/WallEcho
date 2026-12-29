import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
export default [
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "wailsjs/**",
      "node_modules/**",
      "**/*.js",
      "**/*.mjs",
      "**/*.cjs",
    ],
  },
  {
    files: ["**/*.{tsx,ts}"],
    languageOptions: { parser: ts.parser },
    plugins: { "@typescript-eslint": ts.plugin, "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { varsIgnorePattern: "^_$", argsIgnorePattern: "^_$" },
      ],
      "no-debugger": "error",
      "no-unreachable": "error",
    },
  },
];
