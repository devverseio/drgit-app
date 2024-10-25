import { InternalErrorCode } from '~common/enums';
import { ReturnData } from '~common/types';

export const handleReturnError = (error: any, errorCode: InternalErrorCode, errorMessage?: string): ReturnData<any> => {
  return {
    hasError: true,
    errorMessage: errorMessage ?? error.message,
    errorCode,
    stackTrace: error instanceof Error ? error.stack : undefined
  };
};

export const handleReturnData = <T>(data: T): ReturnData<T> => {
  return {
    hasError: false,
    data
  };
};
