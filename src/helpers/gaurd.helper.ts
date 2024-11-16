import { Context } from 'probot';
import {
  BaseError,
  DiffError,
  GenerateReportError,
  GetFileContentError,
  InternalError,
  InvalidApiKeyError,
  InvalidConfigError,
  OctokitError,
  ParseYamlError,
  SendEmailError
} from '~errors';

export const isDiscussion = (
  payload: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>['payload']
): payload is Context<'discussion_comment'>['payload'] => {
  try {
    return 'discussion' in payload;
  } catch {
    return false;
  }
};

export const isPullRequest = (
  payload: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>['payload']
): payload is Context<'pull_request_review_comment'>['payload'] => {
  try {
    return 'pull_request' in payload;
  } catch {
    return false;
  }
};

export const isError = (error: unknown): error is Error => error instanceof Error;

export const isDiffError = (error: unknown): error is DiffError => error instanceof DiffError;

export const isGenerateReportError = (error: unknown): error is GenerateReportError =>
  error instanceof GenerateReportError;

export const isGetFileContentError = (error: unknown): error is GetFileContentError =>
  error instanceof GetFileContentError;

export const isInvalidConfigError = (error: unknown): error is InvalidConfigError =>
  error instanceof InvalidConfigError;

export const isSendEmailError = (error: unknown): error is SendEmailError => error instanceof SendEmailError;

export const isBaseError = (error: unknown): error is BaseError => error instanceof BaseError;

export const isInternalError = (error: unknown): error is InternalError => error instanceof InternalError;

export const isOctokitError = (error: unknown): error is OctokitError => error instanceof OctokitError;

export const isParseYamlError = (error: unknown): error is ParseYamlError => error instanceof ParseYamlError;

export const isInvalidApiKeyError = (error: unknown): error is InvalidApiKeyError =>
  error instanceof InvalidApiKeyError;
