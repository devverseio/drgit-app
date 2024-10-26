export const decodeBase64ToText = (text: string) => {
  return Buffer.from(text, 'base64').toString('utf8');
};
