import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

export default defineConfig([
  {
    files: ["**/*.{js,mjs,cjs}"],
    plugins: { js },
    extends: ["js/recommended"],
    languageOptions: { globals: globals.browser },
  },
]);

// export default [
//   {
//     languageOptions: {
//       globals: globals.browser, // Giúp ESLint hiểu các biến như window, document
//     },
//   },
//   pluginJs.configs.recommended, // Đây là bộ quy tắc chuẩn, bao gồm lỗi no-undef
//   {
//     rules: {
//       "no-undef": "error", // Báo đỏ khi biến chưa định nghĩa
//       "no-unused-vars": "warn", // Cảnh báo khi có biến khai báo mà không dùng
//       "prefer-const": "error", // Khuyên dùng const thay vì let nếu biến không đổi
//     },
//   },
// ];
