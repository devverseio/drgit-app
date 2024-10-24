import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import _ from 'lodash';
import { z } from 'zod';
import { InternalErrorCode } from '~common/enums';
import { DrGitHubConfig, FileItem, OpenAiModel, Report, ReturnData } from '~common/types';
import { appConfig } from '~configs';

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
    return { data: report, hasError: false };
  } catch (error: any) {
    return {
      hasError: true,
      errorMessage: 'Failed to generate AI report. ' + error.message,
      errorCode: InternalErrorCode.GENERATE_AI_REPORT,
      stackTrace: error instanceof Error ? error.stack : undefined
    };
  }
};

export const generateMarkdown = (report: Report[]): string => {
  const currentDate = new Date().toLocaleString();

  const markdown = report
    .map((file) => {
      return `
## ${file.filename}

**Path**: [${file.filename}](${file.path})

**Quality**: ${file.quality}

**Issues**: ${file.issues}

**IssueTypes**: ${file.issueTypes.join(', ')}

**Suggestions**: ${file.suggestions}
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
