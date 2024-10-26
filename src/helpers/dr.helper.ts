import _ from 'lodash';
import { DrGitHubConfig, FileItem, Report } from '~common/types';

export const calculateTpm = (contents: FileItem[]): number => {
  return contents.reduce<number>((acc, file) => {
    return acc + estimateTokenCount(file.content);
  }, 0);
};

export const generateMarkdown = (reports: Report[]): string => {
  const currentDate = new Date().toLocaleString();

  const markdown = reports
    .map((report) => {
      return `
## ${report.filename}

**Path**: [${report.filename}](${report.path})

**Quality**: ${report.quality}

**Issues**: ${report.issues}

**IssueTypes**: ${report.issueTypes.join(', ')}

**Suggestions**: ${report.suggestions}
`;
    })
    .join('\n\n');

  return `# Report\n\n#### Generated on: ${currentDate}\n\n---\n\n${markdown}\n\nFor more information, [visit here](https://www.npmjs.com/package/dr-github)\n`;
};

/**
 *
 * @see https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them
 * @see https://platform.openai.com/docs/guides/rate-limits/usage-tiers?context=tier-one
 */
export const estimateTokenCount = (text: string): number => {
  const ratio = 4; // Assuming 4 characters per token

  return Math.ceil(text.length / ratio);
};

export const mergeConfig = <T extends DrGitHubConfig>(defaultConfig: T, userConfig: T): T => {
  return _.merge(defaultConfig, userConfig);
};

export function cleanString(input: string) {
  return input.replace(/^'|\+$/g, '').trim();
}
