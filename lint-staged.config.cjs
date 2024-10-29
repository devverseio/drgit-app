module.exports = {
  '*.{ts,js,json}': [
    'eslint --cache',
    'prettier --check'
  ],
  '*.{md}': ['prettier --write']
};
