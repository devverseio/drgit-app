export const decodeBase64ToText = (text: string): string => {
  // Clean up the base64 string by removing spaces or line breaks if any
  const cleanedText = text.replace(/\s/g, '');

  // Validate the base64 string (only characters allowed in base64 encoding)
  const base64Pattern = /^[A-Za-z0-9+/=]+$/;

  if (!base64Pattern.test(cleanedText)) {
    throw new Error('Invalid base64 string');
  }

  // Decode and return the result as text
  return Buffer.from(cleanedText, 'base64').toString('utf8');
};

export const isTextContent = (content: string): boolean => {
  const printableChars = [...content].filter((char) => {
    const code = char.charCodeAt(0);

    return (
      (code >= 32 && code <= 126) ||
      (code >= 0x0600 && code <= 0x06ff) ||
      (code >= 0x0400 && code <= 0x04ff) ||
      (code > 0x00ff && code < 0xd800) ||
      (code >= 0xe000 && code <= 0xfffd)
    );
  });

  return printableChars.length / content.length > 0.9;
};

export const cleanDiffString = (input: string): string => input.replace(/^'|\+$/g, '').trim();
