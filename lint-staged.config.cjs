module.exports = {
  '*.{ts,js,json,yml}': [
    'eslint --cache',
    'prettier --check'
  ],
  '*.{md}': ['prettier --check'],
  '*.{hbs,handlebars}': ['ember-template-lint']
};
