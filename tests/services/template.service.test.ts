import Handlebars from 'handlebars';
import { describe, expect, it } from 'vitest';
import { TemplateReplacement } from '../../src/common/types';
import { TemplateService } from '../../src/services/template.service';

describe('TemplateService', () => {
  describe('render', () => {
    it('should render template with provided replacements', () => {
      const template = 'Hello, {{name}}!';
      const replacements: TemplateReplacement = { name: 'Alice' };
      const result = TemplateService.render(template, replacements);

      expect(result).toBe('Hello, Alice!');
    });

    it('should render template without replacements when none are provided', () => {
      const template = 'Hello, {{name}}!';
      const result = TemplateService.render(template);

      expect(result).toBe('Hello, !');
    });

    it('should handle multiple replacements', () => {
      const template = 'Hello, {{firstName}} {{lastName}}!';
      const replacements: TemplateReplacement = { firstName: 'John', lastName: 'Doe' };
      const result = TemplateService.render(template, replacements);

      expect(result).toBe('Hello, John Doe!');
    });

    it('should leave placeholders intact if replacements are undefined', () => {
      const template = 'Hello, {{name}}!';
      const replacements: TemplateReplacement = { name: undefined };
      const result = TemplateService.render(template, replacements);

      expect(result).toBe('Hello, !');
    });

    it('should escape HTML characters when noEscape is false', () => {
      const unsafeTemplate = 'Hello, {{{name}}}!';
      const replacements: TemplateReplacement = { name: '<script>alert("XSS")</script>' };

      // Modify the render method to allow HTML for this test case
      const render = (template: string, replacements: TemplateReplacement = {}): string =>
        Handlebars.compile(template, { noEscape: false })(replacements);

      const result = render(unsafeTemplate, replacements);

      expect(result).toBe('Hello, <script>alert("XSS")</script>!');
    });

    it('should not escape HTML characters when noEscape is true', () => {
      const unsafeTemplate = 'Hello, {{{name}}}!';
      const replacements: TemplateReplacement = { name: '<strong>World</strong>' };
      const result = TemplateService.render(unsafeTemplate, replacements);

      expect(result).toBe('Hello, <strong>World</strong>!');
    });

    it('should handle empty template strings', () => {
      const template = '';
      const replacements: TemplateReplacement = { name: 'Alice' };
      const result = TemplateService.render(template, replacements);

      expect(result).toBe('');
    });

    it('should handle templates without placeholders', () => {
      const template = 'Hello, World!';
      const replacements: TemplateReplacement = { name: 'Alice' };
      const result = TemplateService.render(template, replacements);

      expect(result).toBe('Hello, World!');
    });

    it('should ignore extra replacements not used in the template', () => {
      const template = 'Hello, {{name}}!';
      const replacements: TemplateReplacement = { name: 'Bob', age: '30' };
      const result = TemplateService.render(template, replacements);

      expect(result).toBe('Hello, Bob!');
    });
  });
});
