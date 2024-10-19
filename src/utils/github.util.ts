import { Context } from "probot";
import { FileItem } from "../common/index.js";

export const getGitHubRepoVariable = async (
  variableName: string,
  {
    octokit,
    payload,
  }: Context<
    "pull_request.opened" | "pull_request.reopened" | "pull_request.synchronize"
  >
) => {
  return octokit.actions.getRepoVariable({
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    name: variableName,
  });
};

export const getPullRequestFileContents = async ({
  octokit,
  payload,
}: Context<
  "pull_request.opened" | "pull_request.reopened" | "pull_request.synchronize"
>) => {
  try {
    const contents: FileItem[] = [];

    const { owner, name } = payload.repository;
    const { sha } = payload.pull_request.head;

    const files = await octokit.pulls.listFiles({
      owner: owner.login,
      repo: name,
      pull_number: payload.pull_request.number,
    });

    for (const file of files.data) {
      try {
        const fileContent = await octokit.repos.getContent({
          owner: owner.login,
          repo: name,
          path: file.filename,
          ref: sha,
        });

        if (fileContent.data && "content" in fileContent.data) {
          const content = Buffer.from(
            fileContent.data.content,
            "base64"
          ).toString("utf-8");

          if (content) {
            contents.push({
              name: file.filename,
              path: file.raw_url,
              content,
            });
          }
        }
      } catch (error) {
        console.error(
          `Error fetching content for file ${file.filename}: `,
          error
        );
      }
    }

    return contents;
  } catch (err) {
    console.log("Error fetching content for files: ", err);

    return [];
  }
};
