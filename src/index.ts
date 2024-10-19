import { Probot } from "probot";
import { appConst } from "./common/index.js";
import { calculateTpm } from "./utils/calculate-tpm.util.js";
import {
  generateAiReport,
  generateMarkdown,
  getGitHubRepoVariable,
  getPullRequestFileContents,
} from "./utils/index.js";

export default (app: Probot) => {
  try {
    app.on(
      [
        "pull_request.opened",
        "pull_request.synchronize",
        "pull_request.reopened",
      ],
      async (context) => {
        const { data } = await getGitHubRepoVariable(
          appConst.drGitHubOpenAIApiKeyName,
          context
        );
        const { value: apiKey } = data;
        const fileContents = await getPullRequestFileContents(context);
        const projectTpm = calculateTpm(fileContents);
        console.log(`Total Project TPM: ${projectTpm}`);

        const report = await generateAiReport(fileContents, projectTpm, apiKey);
        console.log(report);

        const markdown = generateMarkdown(report);
        const prComment = context.issue({
          body: markdown,
        });

        await context.octokit.issues.createComment(prComment);
      }
    );
  } catch (err) {
    console.log(`Error: ${err}`);
  }
};
