import { TemplateReplacement } from '~common/types';

export const renderTemplate = (template: string, replacement: TemplateReplacement): string => {
  return Object.entries(replacement).reduce((result, [key, value]) => {
    return result.replace(new RegExp(`\{\{${key}\}\}`, 'g'), value);
  }, template);
};
