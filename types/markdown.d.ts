// TypeScript module declaration for importing Markdown files
// This allows you to import .md files as strings in TypeScript projects

declare module '*.md' {
  // Declare the content of the .md file as a string
  const content: string;

  // Export the content as the default export
  export default content;
}
