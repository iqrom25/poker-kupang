import globals from 'globals';
import svelte from 'eslint-plugin-svelte';
import ts from 'typescript-eslint';

// Setiap $effect harus punya komentar tepat di atasnya: kenapa $derived atau event biasa tidak cukup.
const effectNeedsReason = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      missing: 'Beri komentar di atas $effect: kenapa $derived atau event biasa tidak cukup.'
    }
  },
  create(context) {
    return {
      ExpressionStatement(node) {
        const call = node.expression;
        if (call.type !== 'CallExpression') {
          return;
        }
        const name = context.sourceCode.getText(call.callee);
        if (name !== '$effect' && name !== '$effect.pre') {
          return;
        }
        if (!context.sourceCode.getCommentsBefore(node).length) {
          context.report({ node, messageId: 'missing' });
        }
      }
    };
  }
};

export default ts.config(
  { ignores: ['**/build/**', '**/.svelte-kit/**', '**/node_modules/**', '**/.vercel/**'] },
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { dudumaen: { rules: { 'effect-needs-reason': effectNeedsReason } } },
    rules: {
      // Satu perintah per baris, satu variabel per deklarasi, dan blok selalu memakai kurung kurawal.
      curly: 'error',
      'max-statements-per-line': ['error', { max: 1 }],
      'one-var': ['error', 'never'],
      'prefer-const': ['error', { destructuring: 'all' }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],

      // Ukuran dan kerumitan: peringatan, karena kadang memang wajar.
      complexity: ['warn', 15],
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
      'no-nested-ternary': 'warn',

      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', caughtErrors: 'none' }
      ],
      'dudumaen/effect-needs-reason': 'error',

      // Tidak cocok untuk situs ini: pindah halaman sengaja memuat ulang dengan alamat relatif,
      // dan Set di $state.raw selalu diganti utuh, tidak diubah di tempat.
      'svelte/no-navigation-without-resolve': 'off',
      'svelte/prefer-svelte-reactivity': 'off'
    }
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: ts.parser } }
  },
  {
    // Di file TypeScript dan Svelte, nama yang belum didefinisikan sudah diperiksa svelte-check.
    files: ['**/*.js'],
    languageOptions: { globals: globals.audioWorklet },
    rules: { 'no-undef': 'error' }
  },
  {
    // Tes memuat simulasi panjang yang dibaca berurutan.
    files: ['**/test/**'],
    rules: { complexity: 'off', 'max-lines': 'off', 'max-lines-per-function': 'off' }
  }
);
