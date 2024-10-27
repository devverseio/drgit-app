export const decodeBase64ToText = (text: string): string => Buffer.from(text, 'base64').toString('utf8');
