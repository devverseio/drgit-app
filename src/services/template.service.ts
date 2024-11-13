import Handlebars from 'handlebars';
import { TemplateReplacement } from '~common/types';

export class TemplateService {
  private static instance: TemplateService;

  private constructor() {}

  public static getInstance(): TemplateService {
    if (!TemplateService.instance) {
      TemplateService.instance = new TemplateService();
    }

    return TemplateService.instance;
  }

  render(template: string, replacement: TemplateReplacement = {}): string {
    const compiled = Handlebars.compile(template, { noEscape: true });

    return compiled(replacement);
  }
}
