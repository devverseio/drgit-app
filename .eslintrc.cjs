module.exports = {
  extends: './.eslintrc-js.config.cjs',
  overrides: [
    {
      files: ['**/*.json'],
      extends: './.eslintrc-json.config.cjs'
    },
    {
      files: ['**/*.ts'],
      extends: './.eslintrc-ts.config.cjs'
    }
  ],
  root: true
};
