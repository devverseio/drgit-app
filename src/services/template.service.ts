import Handlebars from 'handlebars';
import { TemplateReplacement } from '~common/types';

export class TemplateService {
  static render(template: string, replacement: TemplateReplacement = {}): string {
    return Handlebars.compile(template, { noEscape: true })(replacement);
  }
}
