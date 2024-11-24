export const addDiscussionCommentGraphql = `
      mutation($discussionId: ID!, $body: String!) {
        addDiscussionComment(input: {discussionId: $discussionId, body: $body}) {
          comment {
            id
            body
          }
        }
      }
      `;
