import Handlebars from 'handlebars';
import { TemplateReplacement } from '~common/types';

export class TemplateService {
  constructor() {}

  render(template: string, replacement: TemplateReplacement = {}): string {
    const compiled = Handlebars.compile(template);

    return compiled(replacement);
  }
}
