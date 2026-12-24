import nx from '@nx/eslint-plugin';

const eslintConfig = [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: ['**/dist', '**/out-tsc', '**/vitest.config.*.timestamp*'],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            {
              sourceTag: '*',
              notDependOnLibsWithTags: ['type:app'],
            },
            {
              sourceTag: 'type:domain',
              onlyDependOnLibsWithTags: ['type:domain'],
            },
            {
              sourceTag: 'type:util',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util'],
            },
            {
              sourceTag: 'type:api',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util', 'type:api'],
            },
            {
              sourceTag: 'type:ui',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util', 'type:ui'],
            },
            {
              sourceTag: 'type:charts',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util', 'type:charts'],
            },
            {
              sourceTag: 'type:feature',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util', 'type:ui', 'type:charts'],
            },
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'type:domain',
                'type:util',
                'type:api',
                'type:ui',
                'type:charts',
                'type:feature',
              ],
            },
            {
              sourceTag: 'type:server',
              onlyDependOnLibsWithTags: ['type:domain'],
            },
            {
              sourceTag: 'scope:shell',
              notDependOnLibsWithTags: ['scope:analytics', 'scope:accounts'],
            },
            {
              sourceTag: 'scope:analytics',
              notDependOnLibsWithTags: ['scope:shell', 'scope:accounts'],
            },
            {
              sourceTag: 'scope:accounts',
              notDependOnLibsWithTags: ['scope:shell', 'scope:analytics'],
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {},
  },
];

export default eslintConfig;
