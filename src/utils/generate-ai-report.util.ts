import { createOpenAI } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { z } from "zod";
import { appConst } from "../common/index.js";
import { FileItem } from "../common/types.common.js";
import { estimateTokenCount } from "../helpers/index.js";

export type Report = {
  filename: string;
  path: string;
  quality: number;
  issues: number;
  issueTypes: string[];
  suggestions: string;
};

export const generateAiReport = async (
  contents: FileItem[],
  projectTpm: number,
  apiKey: string
): Promise<Report[]> => {
  try {
    let tpmLength = 0;

    const openAi = createOpenAI({
      apiKey: apiKey,
      compatibility: "strict",
    });

    console.log(`Total files: ${contents.length}`);

    const report: Report[] = [];

    for (const file of contents) {
      if (!file.name.match(/\.(png|jpeg|ico)$/i)) {
        const contentTpm = estimateTokenCount(file.content ?? "");
        tpmLength += contentTpm;

        if (contentTpm > appConst.drGitHubMaxOpenAiTpm) {
          console.log(
            `❌ ${file.path} is skipped as it exceeds the token limit`
          );

          report.push({
            filename: file.name,
            path: file.path,
            quality: 0,
            issues: -1,
            issueTypes: ["skiped"],
            suggestions:
              "The file is too large to process. Please split the file into smaller files or increase your api key limit",
          });

          continue;
        }

        if (projectTpm > appConst.drGitHubMaxOpenAiTpm) {
          if (tpmLength > appConst.drGitHubMaxOpenAiTpm - 2000) {
            tpmLength = 0;
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }

        try {
          const result = await generateObject({
            model: openAi(
              (appConst.drGitHubOpenAIModelName as string).split(" ")[0]
            ),
            system:
              "This is a code review system that reviews code quality and provides suggestions to improve code quality and fix bugs or issues.",
            prompt: `Filename: ${file.name} \nPath: ${file.path}\n \n Content:\n${file.content}`,
            schema: z.object({
              filename: z.string().describe("The name of the file"),
              path: z.string().describe("The path of the file"),
              quality: z
                .number()
                .describe("The quality of the file in a scale of 1-10"),
              issues: z.number().describe("The number of bugs in the file"),
              issueTypes: z
                .array(z.string())
                .describe(
                  "The types of issues: 'critical' | 'ui' | 'security' | 'linting' | 'deprecated apis' | 'minor'"
                ),
              suggestions: z
                .string()
                .describe(
                  "Suggestions to improve code quality and fix the issues according to the issues to that respective file and provide codes to fix the issues if needed."
                ),
            }),
          });

          report.push(result.object);

          console.log(`✅ ${file.path} checked`);
        } catch (error) {
          report.push({
            filename: file.name,
            path: file.path,
            quality: 0,
            issues: -1,
            issueTypes: ["skiped"],
            suggestions:
              "The file is too large to process. Please split the file into smaller files or increase your api key limit",
          });

          console.log(`❌ ${file.path} is skipped due to an error`);

          continue;
        }
      }
    }

    return report;
  } catch (err: any) {
    throw new Error("Failed to generate AI report. " + err.message);
  }
};
