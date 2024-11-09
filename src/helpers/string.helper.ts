export const decodeBase64ToText = (text: string): string => Buffer.from(text, 'base64').toString('utf8');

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
