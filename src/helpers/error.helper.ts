import { InternalErrorCode } from '~common/enums';
import { ReturnData } from '~common/types';

export const handleFileError = (error: any, errorCode: InternalErrorCode): ReturnData<any> => {
  return {
    hasError: true,
    errorMessage: error.message,
    errorCode,
    stackTrace: error instanceof Error ? error.stack : undefined
  };
};
