module.exports = {
  plugins: ['ember-template-lint-plugin-prettier'],
  extends: ['recommended', 'ember-template-lint-plugin-prettier:recommended'],
  rules: {
    'no-curly-component-invocation': false,
    'no-forbidden-elements': ['script'],
    'no-implicit-this': false,
    'no-inline-styles': false,
    'table-groups': false
  }
};
