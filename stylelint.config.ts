import recommended from "@projectwallace/stylelint-plugin/configs/recommended";
import type { Config } from "stylelint";

// Every rule of @projectwallace/stylelint-plugin is on, because the
// recommended preset includes all of them, and every violation is an error
// (`--max-warnings 0`). The preset's thresholds are loose warnings; the values
// below are the ones measured on src/index.css, so any growth fails the check.
// Lowering a number needs a CSS change that earns it; raising one needs a
// reason.
//
// The stylesheet is linted from source rather than from the build: the QA
// tasks run this check without building first, and source CSS has no hashed
// file names or minified Tailwind output (hundreds of generated `--tw-*`
// properties), so the numbers are deterministic.
const config: Config = {
  plugins: recommended.plugins,
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,
  rules: {
    ...recommended.rules,

    // Tailwind turns each @theme token into utilities (`text-ochre`,
    // `text-heading`, `rounded-lg`) used from the TSX, which a lint of the
    // stylesheet alone cannot see.
    "projectwallace/no-unused-custom-properties": [
      true,
      { ignore: [/^--(?:color|text|radius|font)-/u] },
    ],

    // Size: raw counts of what the stylesheet contains.
    "projectwallace/max-file-size": 9163,
    "projectwallace/max-lines-of-code": 247,
    "projectwallace/max-rules": 43,
    "projectwallace/max-atrules": 9,
    "projectwallace/max-selectors": 51,
    "projectwallace/max-declarations": 187,
    "projectwallace/max-comments": 12,
    "projectwallace/max-comment-size": 1148,
    "projectwallace/max-embedded-content-size": 466,

    // Complexity. The average rules accept whole numbers only, so they sit at
    // the next integer above the measured value.
    "max-nesting-depth": 1,
    "selector-max-specificity": "0,3,0",
    "projectwallace/max-selector-complexity": 4,
    "projectwallace/max-selectors-per-rule": 3,
    "projectwallace/max-declarations-per-rule": 13,
    "projectwallace/max-average-selectors-per-rule": 2,
    "projectwallace/max-average-declarations-per-rule": 4,
    "projectwallace/max-average-selector-complexity": 2,
    "projectwallace/max-average-selector-specificity": [0, 1.1569, 0.4118],
    "projectwallace/max-important-ratio": 0.0107,
    "projectwallace/max-spacing-resets": 0,
    "projectwallace/min-selector-uniqueness-ratio": 0.9019,
    "projectwallace/min-declaration-uniqueness-ratio": 0.7165,

    // Design tokens: how many distinct values the design uses.
    "projectwallace/max-unique-colors": 28,
    "projectwallace/max-unique-color-formats": 3,
    "projectwallace/max-unique-custom-properties": 23,
    "projectwallace/max-unique-font-families": 2,
    "projectwallace/max-unique-font-sizes": 1,
    "projectwallace/max-unique-line-heights": 2,
    "projectwallace/max-unique-units": 7,
    "projectwallace/max-unique-z-indexes": 0,
    "projectwallace/max-unique-box-shadows": 1,
    "projectwallace/max-unique-text-shadows": 1,
    "projectwallace/max-unique-border-radiuses": 3,
    "projectwallace/max-unique-gradients": 1,
    "projectwallace/max-unique-durations": 4,
    "projectwallace/max-unique-animation-functions": 1,
    "projectwallace/max-unique-media-queries": 1,
    "projectwallace/max-unique-supports-queries": 1,
    "projectwallace/max-unique-keyframes": 0,
    "projectwallace/max-unique-layers": 2,
  },
};

export default config;
