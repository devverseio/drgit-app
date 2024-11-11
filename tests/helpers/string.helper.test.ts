import { describe, expect, it } from 'vitest';
import { cleanDiffString, decodeBase64ToText, isTextContent } from '../../src/helpers';

describe('Helper Functions', () => {
  describe('decodeBase64ToText', () => {
    it('should decode a valid base64 string successfully', () => {
      const base64String = 'SGVsbG8gd29ybGQ='; // "Hello world"
      const result = decodeBase64ToText(base64String);

      expect(result).toBe('Hello world');
    });

    it('should throw an error for invalid base64 input', () => {
      const invalidBase64 = 'invalid base64';

      expect(() => decodeBase64ToText(invalidBase64)).toThrowError('Invalid base64 string');
    });

    it('should decode a base64 string with spaces or line breaks correctly', () => {
      const base64WithSpaces = 'SGVs bG8gd29yb GQ=';
      const result = decodeBase64ToText(base64WithSpaces);

      expect(result).toBe('Hello world');
    });

    it('should throw an error for an empty string', () => {
      const emptyString = '';

      expect(() => decodeBase64ToText(emptyString)).toThrowError('Invalid base64 string');
    });

    it('should throw an error for a string containing characters not valid in base64 encoding', () => {
      const invalidChars = 'SGVs$bg#=='; // Invalid characters in base64

      expect(() => decodeBase64ToText(invalidChars)).toThrowError('Invalid base64 string');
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
