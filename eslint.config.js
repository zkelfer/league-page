import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

/** @type {import('eslint').Linter.Config[]} */
export default [
	{
		ignores: ['.svelte-kit/', '.vercel/', 'build/', 'node_modules/', 'static/']
	},
	js.configs.recommended,
	...svelte.configs['flat/recommended'],
	prettier,
	...svelte.configs['flat/prettier'],
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// Legacy template code leans on these heavily; keep them visible without failing CI.
			'no-unused-vars': 'warn',
			'no-empty': 'warn',
			'no-useless-escape': 'warn',
			'svelte/no-immutable-reactive-statements': 'warn',
			'svelte/no-reactive-reassign': 'warn',
			'svelte/require-each-key': 'off',
			'svelte/no-at-html-tags': 'warn',
			'svelte/no-navigation-without-resolve': 'off',
			'svelte/prefer-svelte-reactivity': 'off'
		}
	}
];
