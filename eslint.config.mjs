import js from "@eslint/js";
import vue from "eslint-plugin-vue";
import globals from "globals";
import tseslint from "typescript-eslint";
import vueParser from "vue-eslint-parser";
import prettier from "eslint-config-prettier/flat";
import uiStyle from "./tools/eslint/ui-style.mjs";

export default [
  {
    ignores: [
      "**/.nuxt/**",
      "**/.output/**",
      "**/dist/**",
      "**/dist-worker/**",
      "**/generated/**",
      ".demo/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs["flat/recommended"],
  {
    files: ["**/*.{ts,tsx,mjs,js}"],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      "no-undef": "off",
    },
  },
  {
    files: ["**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        ecmaVersion: "latest",
        parser: tseslint.parser,
        sourceType: "module",
      },
      globals: globals.browser,
    },
    rules: {
      "no-undef": "off",
    },
  },
  {
    files: ["apps/web/app/**/*.vue"],
    plugins: { "ui-style": uiStyle },
    rules: {
      "ui-style/prefer-time-picker": "error",
      "ui-style/prefer-message": "error",
      "ui-style/prefer-tag": "error",
      "ui-style/prefer-date-picker": "error",
      "ui-style/prefer-dialog": "error",
      "ui-style/prefer-drawer": "error",
      "ui-style/dialog-behavior": "error",
      "ui-style/float-label": "error",
    },
  },
  {
    files: ["apps/web/app/components/AppDialog.vue"],
    rules: { "ui-style/prefer-dialog": "off", "ui-style/dialog-behavior": "off" },
  },
  {
    files: ["apps/web/app/components/AppDrawer.vue"],
    rules: { "ui-style/prefer-drawer": "off", "ui-style/dialog-behavior": "off" },
  },
  {
    files: ["apps/web/app/components/AppMessage.vue"],
    rules: { "ui-style/prefer-message": "off" },
  },
  {
    files: ["apps/web/app/components/AppTag.vue"],
    rules: { "ui-style/prefer-tag": "off" },
  },
  {
    files: ["apps/web/app/components/TimePicker.vue"],
    rules: { "ui-style/prefer-time-picker": "off" },
  },
  prettier,
];
