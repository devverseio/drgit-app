import { createOpenAI } from '@ai-sdk/openai';
import { generateObject, generateText } from 'ai';
import _ from 'lodash';
import { Context } from 'probot';
import { z } from 'zod';
import { openAiModels } from '~common/consts';
import { InternalErrorCode } from '~common/enums';
import {
  CombinedLineGroup,
  DiffLine,
  DiffPosition,
  DrGitHubConfig,
  FileItem,
  OpenAiModel,
  Report,
  ReturnData
} from '~common/types';
import { appConfig } from '~configs';
import { handleReturnData, handleReturnError } from './error.helper';

export const calculateTpm = (contents: FileItem[]): number => {
  return contents.reduce<number>((acc, file) => {
    return acc + estimateTokenCount(file.content);
  }, 0);
};

const makeSkippedLargeFileReport = (file: FileItem): Report => {
  return {
    filename: file.name,
    path: file.path,
    quality: 0,
    issues: -1,
    issueTypes: ['skipped'],
    suggestions:
      'The file is too large to process. Please split the file into smaller files or increase your api key limit'
  };
};

export const generateAiReport = async (
  contents: FileItem[],
  projectTpm: number,
  apiKey: string,
  model?: OpenAiModel,
  conventions?: string
): Promise<ReturnData<Report[]>> => {
  try {
    let tpmLength = 0;

    const openAi = createOpenAI({ apiKey, compatibility: 'strict' });
    const reportPromises: Promise<Report>[] = contents
      .filter((file) => {
        return !file.name.match(/\.(png|jpeg|ico)$/i);
      }) // Filter out non-code files
      .map(async (file) => {
        const contentTpm = estimateTokenCount(file.content ?? '');
        tpmLength += contentTpm;

        // Check if the file exceeds token limits
        if (contentTpm > appConfig.openAi.maxTpm) {
          return makeSkippedLargeFileReport(file);
        }

        // Rate limit logic
        if (projectTpm > appConfig.openAi.maxTpm && tpmLength > appConfig.openAi.maxTpm - 2000) {
          tpmLength = 0;
          await new Promise((resolve) => {
            return setTimeout(resolve, 1000);
          }); // Artificial rate limit management
        }

        try {
          const isModelValid = !!model && openAiModels.includes(model);
          const result = await generateObject({
            model: openAi(isModelValid ? model : appConfig.openAi.modelName.split(' ')[0]),
            system: conventions?.length
              ? `This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues and also check the following conventions strictly: \n${conventions}`
              : 'This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues.',
            prompt: `Filename: ${file.name}\nPath: ${file.path}\nContent:\n${file.content}`,
            schema: z.object({
              filename: z.string().describe('The name of the file'),
              path: z.string().describe('The path of the file'),
              quality: z.number().describe('The quality of the file in a scale of 1-10'),
              issues: z.number().describe('The number of bugs in the file'),
              issueTypes: z
                .array(z.string())
                .describe(
                  "The types of issues: 'critical' | 'ui' | 'security' | 'linting' | 'deprecated apis' | 'minor'"
                ),
              suggestions: z
                .string()
                .describe(
                  'Suggestions to improve code quality and fix the issues according to the issues to that respective file and provide codes to fix the issues if needed.'
                )
            })
          });

          return result.object;
        } catch {
          return makeSkippedLargeFileReport(file);
        }
      });

    const report = await Promise.all(reportPromises);

    return handleReturnData(report);
  } catch (error: any) {
    return handleReturnError(
      error,
      InternalErrorCode.GENERATE_AI_REPORT,
      'Failed to generate AI report. ' + error.message
    );
  }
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

export const getDiffPositions = async (
  context: Context<'pull_request'>
): Promise<ReturnData<(DiffPosition | null)[]>> => {
  const { owner, repo } = context.repo();
  const pullRequestNumber = context.payload.pull_request.number;

  try {
    const files = await context.octokit.pulls.listFiles({
      owner,
      repo,
      pull_number: pullRequestNumber
    });

    const diffPositions = files.data
      .map((file) => {
        if (file.patch) {
          const lines = file.patch.split('\n');
          const positions: { path: string; line: number; content: string }[] = [];

          lines.forEach((line, index) => {
            if (line.startsWith('+') && !line.startsWith('+++')) {
              positions.push({
                path: file.filename,
                line: index + 1,
                content: line.slice(1)
              });
            }
          });

          const combinedPositions = combineConsecutiveLines(positions);

          return {
            path: file.filename,
            positions: combinedPositions
          };
        }

        return null;
      })
      .filter(Boolean);

    return handleReturnData(diffPositions);
  } catch (error: any) {
    return handleReturnError(error, InternalErrorCode.DIFF, 'Error fetching diff positions.');
  }
};

export function cleanString(input: string) {
  return input.replace(/^'|\+$/g, '').trim();
}

export const combineConsecutiveLines = (data: DiffLine[]): CombinedLineGroup[] => {
  let result: CombinedLineGroup[] = [];

  if (data.length === 0) {
    return result;
  } // Return empty if there's no data

  let tempGroup: CombinedLineGroup = {
    startDiffPosition: data[0].line,
    endDiffPosition: data[0].line,
    content: ''
  };

  for (let index = 0; index < data.length; index++) {
    const currentLine = data[index];

    // Initialize the content of the first line with a code block
    if (index === 0) {
      tempGroup.content += `\`\`\`\`\ndiff\n`;
    }

    if (index > 0) {
      const prevLine = data[index - 1];

      if (currentLine.line === prevLine.line + 1) {
        tempGroup.endDiffPosition = currentLine.line;
        tempGroup.content += `\n${currentLine.content}`;
      } else {
        // Close the previous code block
        tempGroup.content += '\n```\n';
        result.push(tempGroup);

        // Start a new group
        tempGroup = {
          startDiffPosition: currentLine.line,
          endDiffPosition: currentLine.line,
          content: ''
        };

        // Start a new code block for the new line
        tempGroup.content += `\`\`\`diff\n${currentLine.content}`;
      }
    } else {
      // If it's the first line, add its content directly
      tempGroup.content += currentLine.content;
    }
  }

  // Close the last code block and push the final group
  tempGroup.content += `\\n\`\`\\n`;
  result.push(tempGroup);

  return result;
};

export const generateAiReview = async (
  content: string,
  diff: string,
  apiKey: string,
  model?: OpenAiModel,
  conventions?: string
): Promise<string> => {
  const openAi = createOpenAI({ apiKey, compatibility: 'strict' });

  const result = await generateText({
    model: openAi(model || appConfig.openAi.modelName),
    system:
      'This is a code review which has heavy experience in the reviewing pull request and gives necessary fixes, suggestions for the given diff changes by analyzing the given content',
    prompt: `content: ${content}, diff changes: ${cleanString(diff)}`
  });

  return result.text;
};
