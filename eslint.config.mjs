// SPDX-License-Identifier: AGPL-3.0-only
// v2.77 code health (roadmap item 12): ESLint with the rules that find real mistakes (a name that is not defined,
// code that can never run, a key written twice, a comparison that is always true or false). Style is not checked.
// Run: npm install --prefix /tmp/lint eslint@9.39.5 globals@16.5.0, then
//      ESLINT_GLOBALS=/tmp/lint/node_modules/globals/index.js /tmp/lint/node_modules/.bin/eslint
// (the Tests workflow does this; nothing is added to the repository's own dependencies).
const globals = (await import(process.env.ESLINT_GLOBALS ?? 'globals')).default;
export default [
  { ignores: ['site/app/js/vendor/**', 'site/app/vendor/**', 'desktop/**', '**/node_modules/**', 'video/**', 'site/app/data/**', 'site/fluid/dat.gui.min.js', 'site/**/*.min.js'] },
  {
    files: ['site/**/*.js', 'site/**/*.mjs', 'tools/**/*.mjs', 'tools/**/*.js', 'proxy/**/*.js', 'proxy/**/*.mjs', 'tests/**/*.mjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser, ...globals.node, ...globals.serviceworker } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-undef': 'error', 'no-unreachable': 'error', 'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error', 'no-self-assign': 'error', 'no-unsafe-finally': 'error', 'no-unsafe-negation': 'error',
      'use-isnan': 'error', 'valid-typeof': 'error', 'no-func-assign': 'error', 'no-import-assign': 'error', 'no-const-assign': 'error',
      'no-class-assign': 'error', 'no-compare-neg-zero': 'error', 'no-cond-assign': ['error', 'except-parens'],
      'no-constant-binary-expression': 'error', 'no-loss-of-precision': 'error', 'no-self-compare': 'error', 'no-unused-private-class-members': 'error',
    },
  },
];
