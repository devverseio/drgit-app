import { InternalErrorCode } from '~common/enums';

type WithData<Data> = { data: Data; hasError: false };

type WithError = {
  hasError: true;
  errorMessage: string;
  errorCode: InternalErrorCode;
  stackTrace?: string;
};

export type ReturnData<Data> = WithData<Data> | WithError;
