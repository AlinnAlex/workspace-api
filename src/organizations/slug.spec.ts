import { InvalidInputError } from '../common/errors.js';
import { checkSlug, deriveSlug } from './slug.js';

// Plain functions: no Nest, no database, no HTTP. They run in milliseconds,
// which is one of the things moving the rules out of the controller buys.
describe('deriveSlug', () => {
  it('lowercases and joins words with single dashes', () => {
    expect(deriveSlug('Acme Corp')).toBe('acme-corp');
    expect(deriveSlug('  Acme -- Corp!! ')).toBe('acme-corp');
  });

  it('drops accents and diacritics', () => {
    expect(deriveSlug('Școala Mea')).toBe('scoala-mea');
    expect(deriveSlug('Café Ünïon')).toBe('cafe-union');
  });

  it('never ends with a dash after cutting a long name', () => {
    const slug = deriveSlug(`${'a'.repeat(47)} corp`);

    expect(slug).toBe('a'.repeat(47));
  });
});

describe('checkSlug', () => {
  it('accepts lowercase letters, digits and single dashes', () => {
    expect(() => checkSlug('acme-corp-2')).not.toThrow();
  });

  it.each(['ab', 'a'.repeat(49), 'Acme', 'acme--corp', '-acme', 'acme corp'])(
    'refuses %j',
    (slug) => {
      expect(() => checkSlug(slug)).toThrow(InvalidInputError);
    },
  );

  it('refuses a reserved slug', () => {
    expect(() => checkSlug('admin')).toThrow('slug "admin" is reserved');
  });
});
