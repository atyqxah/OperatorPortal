module.exports = {
  root: true,
  extends: [
    '@remix-run/eslint-config',
    '@remix-run/eslint-config/node',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'eslint:recommended',
  ],
  settings: {
    react: {
      version: 'detect', // or specify the exact version, e.g., "16.13.1"
    },
  },
  env: {
    browser: true,
    es2021: true,
    node: true,
  },

  overrides: [
    {
      env: {
        node: true,
      },
      files: ['.eslintrc.{js,cjs}'],
      parserOptions: {
        sourceType: 'script',
      },
    },
  ],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: ['react'],
  rules: {
    'no-unused-vars': 'warn',
    'react/prop-types': 'warn',
    'no-fallthrough': 'off',
  },
};
