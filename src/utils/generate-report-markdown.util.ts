import { Report } from "../common/types.common.js";

export const generateMarkdown = (report: Report[]): string => {
  const datetime = new Date().toLocaleString();

  let markdown = `# Project Report\n\n #### Generated on: ${datetime}\n\n---\n\n`;

  report.forEach((file) => {
    markdown += `## ${file.filename}\n\n`;
    markdown += `**Path**: [${file.filename}](${file.path})\n\n`;
    markdown += `**Quality**: ${file.quality}\n\n`;
    markdown += `**Issues**: ${file.issues}\n\n`;
    markdown += `**IssueTypes**: ${file.issueTypes}\n\n`;
    markdown += `**Suggestions**:\n${file.suggestions}\n\n`;
  });

  markdown += `\n\n
    ## Copyright\n\n
    Copyright (c) 2024 Chinmaya Sa. All rights reserved.
  
    Dr. Github is a CLI tool that examines projects from local directories or GitHub repositories using AI. 
  
    This software is licensed under the MIT. See the LICENSE file for details.
  
    For more information, visit [https://www.npmjs.com/package/dr-github](https://www.npmjs.com/package/dr-github).
    `;

  return markdown;
};
