module.exports = {
  '*.{ts,js,json,yml}': [
    'eslint --cache',
    'prettier --check'
  ],
  '*.{md}': ['prettier --write']
};
