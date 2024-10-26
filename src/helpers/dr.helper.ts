import _ from 'lodash';
import { encoding_for_model as encodeForModel, TiktokenModel } from 'tiktoken';
import { DrGitHubConfig, FileItem, Report } from '~common/types';

export const calculateTokens = (contents: FileItem[], modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);

  const tokens = contents.reduce<number>((acc, file) => {
    const tokens = encoding.encode(file.content);
    return acc + tokens.length;
  }, 0);

  // Clean up encoding resources
  encoding.free();

  return tokens;
};

export const calculateContentTokens = (content: string, modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);
  const tokens = encoding.encode(content);

  // Clean up encoding resources
  encoding.free();

  return tokens.length;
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

export const mergeConfig = <T extends DrGitHubConfig>(defaultConfig: T, userConfig: T): T => {
  return _.merge(defaultConfig, userConfig);
};
