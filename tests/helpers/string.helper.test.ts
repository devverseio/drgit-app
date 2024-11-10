import { describe, expect, it } from 'vitest';
import { cleanDiffString, decodeBase64ToText, isTextContent } from '../../src/helpers';

describe('Helper Functions', () => {
  describe('decodeBase64ToText', () => {
    it('should decode a valid base64 string to text', () => {
      const base64 = 'SGVsbG8gd29ybGQ='; // Base64 for "Hello world"
      const result = decodeBase64ToText(base64);

      expect(result).toBe('Hello world');
    });

    it('should throw an error for invalid base64 input', () => {
      const invalidBase64 = 'invalid base64';

      expect(() => decodeBase64ToText(invalidBase64)).toThrowError();
    });
  });

  describe('isTextContent', () => {
    it('should return true for content with mostly printable characters', () => {
      const content = 'Hello, world!';
      const result = isTextContent(content);

      expect(result).toBe(true);
    });

    it('should return false for content with mostly non-printable characters', () => {
      const content = String.fromCharCode(0x01); // Non-printable character
      const result = isTextContent(content);

      expect(result).toBe(false);
    });

    it('should return true for content with a mix of printable and non-printable characters', () => {
      const content = 'Text with a \u0600arabic char'; // Arabic char (code point 0x0600)
      const result = isTextContent(content);

      expect(result).toBe(true);
    });
  });

  describe('cleanDiffString', () => {
    it('should remove leading single quote', () => {
      const diffString = "'Hello";
      const result = cleanDiffString(diffString);

      expect(result).toBe('Hello');
    });

    it('should remove ending plus sign', () => {
      const diffString = 'world+';
      const result = cleanDiffString(diffString);

      expect(result).toBe('world');
    });

    it('should return a trimmed version of the string', () => {
      const diffString = '  Hello world  ';
      const result = cleanDiffString(diffString);

      expect(result).toBe('Hello world');
    });

    it('should return an empty string if input only contains symbols to be removed', () => {
      expect(cleanDiffString("'")).toBe('');
      expect(cleanDiffString('+')).toBe('');
    });
  });
});
