import {
  encoding_for_model as encodeForModel,
  encoding_for_model as encodeForModelMock,
  TiktokenModel
} from 'tiktoken';
import { MockedFunction, vi } from 'vitest';
import { FileContent } from '../../src/common/types';
import { calculateContentTokens, calculateTokens } from '../../src/helpers';

// Define the mock structure for encodeForModel
type MockEncoding = {
  encode: (content: string) => { length: number };
  free: () => void;
};

// Mock the tiktoken module with a typed mock return
vi.mock('tiktoken', () => ({
  encoding_for_model: vi.fn().mockReturnValue({
    encode: vi.fn(),
    free: vi.fn()
  } as MockEncoding)
}));

describe('calculateTokens', () => {
  let encodeForModelTypedMock: MockedFunction<typeof encodeForModel>;

  beforeEach(() => {
    encodeForModelTypedMock = vi.mocked(encodeForModelMock);
  });

  it('should calculate total tokens from file contents for a given model', () => {
    const mockModel = 'some-model' as TiktokenModel;
    const mockContent1 = 'file content 1';
    const mockContent2 = 'file content 2';
    const mockFileContents: FileContent[] = [
      { name: 'file1.txt', path: '/path/to/file1', content: mockContent1 },
      { name: 'file2.txt', path: '/path/to/file2', content: mockContent2 }
    ];

    // Mocking the encoding behavior
    const mockEncode = vi.fn(() => ({ length: 3 }));
    encodeForModelTypedMock.mockReturnValue({ encode: mockEncode, free: vi.fn() });

    const result = calculateTokens(mockFileContents, mockModel);

    expect(mockEncode).toHaveBeenCalledWith(mockContent1);
    expect(mockEncode).toHaveBeenCalledWith(mockContent2);
    expect(result).toBe(6); // 3 tokens for each file
  });

  it('should handle an empty array of file contents', () => {
    const mockModel = 'some-model' as TiktokenModel;
    const mockFileContents: FileContent[] = [];

    encodeForModelTypedMock.mockReturnValue({
      encode: vi.fn(() => ({ length: 0 })),
      free: vi.fn()
    });

    const result = calculateTokens(mockFileContents, mockModel);
    expect(result).toBe(0);
  });

  it('should clean up encoding resources', () => {
    const mockModel = 'some-model' as TiktokenModel;
    const mockContent = 'some content';
    const mockFileContents: FileContent[] = [{ name: 'file1.txt', path: '/path/to/file1', content: mockContent }];

    const freeMock = vi.fn();
    encodeForModelTypedMock.mockReturnValue({
      encode: vi.fn(() => ({ length: 3 })),
      free: freeMock
    });

    calculateTokens(mockFileContents, mockModel);
    expect(freeMock).toHaveBeenCalled();
  });
});

describe('calculateContentTokens', () => {
  let encodeForModelTypedMock: MockedFunction<typeof encodeForModel>;

  beforeEach(() => {
    encodeForModelTypedMock = vi.mocked(encodeForModelMock);
  });

  it('should calculate tokens for a single content string for a given model', () => {
    const mockModel = 'some-model' as TiktokenModel;
    const mockContent = 'some content';

    const mockEncode = vi.fn(() => ({ length: 3 }));
    encodeForModelTypedMock.mockReturnValue({ encode: mockEncode, free: vi.fn() });

    const result = calculateContentTokens(mockContent, mockModel);
    expect(mockEncode).toHaveBeenCalledWith(mockContent);
    expect(result).toBe(3);
  });

  it('should clean up encoding resources', () => {
    const mockModel = 'some-model' as TiktokenModel;
    const mockContent = 'some content';

    const freeMock = vi.fn();
    encodeForModelTypedMock.mockReturnValue({
      encode: vi.fn(() => ({ length: 3 })),
      free: freeMock
    });

    calculateContentTokens(mockContent, mockModel);
    expect(freeMock).toHaveBeenCalled();
  });

  it('should handle empty content gracefully', () => {
    const mockModel = 'some-model' as TiktokenModel;
    const mockContent = '';

    const mockEncode = vi.fn(() => ({ length: 0 }));
    encodeForModelTypedMock.mockReturnValue({ encode: mockEncode, free: vi.fn() });

    const result = calculateContentTokens(mockContent, mockModel);
    expect(result).toBe(0);
  });
});
