import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import _ from 'lodash';
import { z } from 'zod';
import { InternalErrorCode } from '~common/enums';
import { DrGitHubConfig, FileItem, OpenAiModel, Report, ReturnData } from '~common/types';
import { appConfig } from '~configs';

export const calculateTpm = (contents: FileItem[]) => {
  return contents.reduce<number>((acc, file) => {
    const tokenCount = estimateTokenCount(file.content);

    return acc + tokenCount;
  }, 0);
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

    const openAi = createOpenAI({
      apiKey,
      compatibility: 'strict'
    });

    console.log(`Total files: ${contents.length}`);

    const report: Report[] = [];

    for (const file of contents) {
      if (!file.name.match(/\.(png|jpeg|ico)$/i)) {
        const contentTpm = estimateTokenCount(file.content ?? '');
        tpmLength += contentTpm;

        if (contentTpm > appConfig.drGitHubMaxOpenAiTpm) {
          console.log(`❌ ${file.path} is skipped as it exceeds the token limit`);

          report.push({
            filename: file.name,
            path: file.path,
            quality: 0,
            issues: -1,
            issueTypes: ['skipped'],
            suggestions:
              'The file is too large to process. Please split the file into smaller files or increase your api key limit'
          });

          continue;
        }

        if (projectTpm > appConfig.drGitHubMaxOpenAiTpm) {
          if (tpmLength > appConfig.drGitHubMaxOpenAiTpm - 2000) {
            tpmLength = 0;
            await new Promise((resolve) => {
              return setTimeout(resolve, 1000);
            });
          }
        }

        try {
          const isModel = model && ['gpt-3.5-turbo', 'gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-4'].includes(model);
          const result = await generateObject({
            model: openAi(isModel ? model : (appConfig.drGitHubOpenAiModelName as string).split(' ')[0]),
            system: conventions?.length
              ? `
             This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues and also check the following conventions strictly: \n${conventions}
              `
              : 'This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues.',
            prompt: `Filename: ${file.name} \nPath: ${file.path}\n \n Content:\n${file.content}`,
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

          report.push(result.object);

          console.log(`✅ ${file.path} checked`);
        } catch {
          report.push({
            filename: file.name,
            path: file.path,
            quality: 0,
            issues: -1,
            issueTypes: ['skipped'],
            suggestions:
              'The file is too large to process. Please split the file into smaller files or increase your api key limit'
          });

          console.log(`❌ ${file.path} is skipped due to an error`);

          continue;
        }
      }
    }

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

  let markdown = `# Report\n\n #### Generated on: ${currentDate}\n\n---\n\n`;

  report.forEach((file) => {
    markdown += `## ${file.filename}\n\n`;
    markdown += `**Path**: [${file.filename}](${file.path})\n\n`;
    markdown += `**Quality**: ${file.quality}\n\n`;
    markdown += `**Issues**: ${file.issues}\n\n`;
    markdown += `**IssueTypes**: ${file.issueTypes}\n\n`;
    markdown += `**Suggestions**:\n${file.suggestions}\n\n`;
  });

  markdown += `\n\n
For more information, [visit here](https://www.npmjs.com/package/dr-github)
    `;

  return markdown;
};

/**
 *
 * @see https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them
 * @see https://platform.openai.com/docs/guides/rate-limits/usage-tiers?context=tier-one
 */
export const estimateTokenCount = (text: string) => {
  const ratio = 4;
  const totalChars = text.length;
  const estimatedTokenCount = Math.ceil(totalChars / ratio);

  return estimatedTokenCount;
};

export const mergeConfig = <T extends DrGitHubConfig>(defaultConfig: T, userConfig: T): T => {
  return _.merge<T, T>(defaultConfig, userConfig);
};
