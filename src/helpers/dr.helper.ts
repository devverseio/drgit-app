import { createOpenAI } from '@ai-sdk/openai';
import { generateObject, generateText } from 'ai';
import { diffLines } from 'diff';
import _ from 'lodash';
import { Context } from 'probot';
import { z } from 'zod';
import { InternalErrorCode } from '~common/enums';
import { DrGitHubConfig, FileItem, OpenAiModel, Report, ReturnData } from '~common/types';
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
          console.log(`❌ ${file.path} is skipped as it exceeds the token limit`);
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
          const isModelValid =
            !!model && ['gpt-3.5-turbo', 'gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-4'].includes(model);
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

          console.log(`✅ ${file.path} checked`);

          return result.object;
        } catch {
          console.log(`❌ ${file.path} is skipped due to an error`);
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

export const getDiffs = (oldContent: string, newContent: string) => {
  const diffs = diffLines(oldContent, newContent);
  console.log('old', oldContent, 'new', newContent);

  return diffs.filter((part) => {
    return part.added || part.removed;
  });
};

export const generateCommentsForDiffs = async (
  oldFile: FileItem,
  newFile: FileItem,
  apiKey: string,
  model?: OpenAiModel
): Promise<Report[]> => {
  try {
    const openAi = createOpenAI({ apiKey, compatibility: 'strict' });
    const diffs = getDiffs(oldFile.content, newFile.content);
    console.log('Diffs', diffs);

    const report: Report[] = [];

    for (const diff of diffs) {
      try {
        const result = await generateObject({
          model: openAi(model || 'gpt-4'),
          system: 'This is a code review system that analyzes diffs between file versions and provides comments.',
          prompt: `Filename: ${newFile.name} \n Path: ${newFile.path} \n Diff: \n ${diff.value}`,
          schema: z.object({
            filename: z.string().describe('The name of the file'),
            path: z.string().describe('The path of the file'),
            diffComment: z.string().describe('AI-generated comment for the diff')
          })
        });

        // report.push({
        //   filename: newFile.name,
        //   path: newFile.path,
        //   quality: 0, // Placeholder for now
        //   issues: -1, // Placeholder
        //   issueTypes: ['diff'],
        //   suggestions: result.object.diffComment
        // });

        console.log('Result', result.object);

        console.log(`✅ Diff in ${newFile.path} reviewed`);
      } catch (error) {
        console.log(`❌ Error reviewing diff in ${newFile.path}:`, error);
      }
    }

    return report;
  } catch (err: any) {
    throw new Error('Failed to generate comments for diffs. ' + err.message);
  }
};

export type DiffLine = {
  line: number;
  content: string;
};

export type CombinedLineGroup = {
  startingDiffPosition: number;
  endingDiffPosition: number;
  content: string;
};

export type DiffPosition = {
  path: string;
  positions: CombinedLineGroup[];
};

export const getDiffPositions = async (context: Context<'pull_request'>): Promise<(DiffPosition | null)[]> => {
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
          // console.log({
          //   path: file.filename,
          //   positions
          // });
          const combinedPositions = combineConsecutiveLines(positions);
          return {
            path: file.filename,
            positions: combinedPositions
          };
        }
        return null;
      })
      .filter(Boolean);

    // console.log('Diff positions:', diffPositions);

    return diffPositions;
  } catch (error) {
    console.error('Error fetching diff positions:', error);
    return [];
  }
};

export function cleanString(input) {
  // Remove the starting single quote and the trailing plus sign
  // Match and remove single quote at the start and trailing '+' sign at the end
  return input.replace(/^'|\+$/g, '').trim();
}

export const combineConsecutiveLines = (data: DiffLine[]): CombinedLineGroup[] => {
  let result: CombinedLineGroup[] = [];

  if (data.length === 0) {
    return result;
  } // Return empty if there's no data

  let tempGroup: CombinedLineGroup = {
    startingDiffPosition: data[0].line,
    endingDiffPosition: data[0].line,
    content: ''
  };

  for (let i = 0; i < data.length; i++) {
    const currentLine = data[i];

    // Initialize the content of the first line with a code block
    if (i === 0) {
      tempGroup.content += `\`\`\`\`\ndiff\n`;
    }

    if (i > 0) {
      const prevLine = data[i - 1];

      if (currentLine.line === prevLine.line + 1) {
        tempGroup.endingDiffPosition = currentLine.line;
        tempGroup.content += `\n${currentLine.content}`;
      } else {
        // Close the previous code block
        tempGroup.content += '\n```\n';
        result.push(tempGroup);

        // Start a new group
        tempGroup = {
          startingDiffPosition: currentLine.line,
          endingDiffPosition: currentLine.line,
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

export const genereteAiReview = async (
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
      'This is a code review which has heavy experience in the reviewing pull request and gives necessery fixes, suggesstions for the given diff changes by analyzing the given content',
    prompt: `content: ${content}, diff changes: ${cleanString(diff)}`
  });
  // console.log(`Result for diff from ${pos.startingDiffPosition} to ${pos.endingDiffPosition}`);
  return result.text;
};
