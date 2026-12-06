import { describe, expect, it } from 'vitest';
import { LANGUAGES, suggestedLanguage } from './languages';

const codes = LANGUAGES.map((l) => l.code);

describe('suggestedLanguage', () => {
  it('offers the device language when we have it', () => {
    expect(suggestedLanguage(['de-DE', 'en'], codes)).toBe('de');
    expect(suggestedLanguage(['ko'], codes)).toBe('ko');
  });
  it('stays quiet for English phones, even with other languages after', () => {
    expect(suggestedLanguage(['en-GB', 'cy-GB', 'cy'], codes)).toBeNull();
  });
  it('stays quiet for languages we lack', () => {
    expect(suggestedLanguage(['zh-CN', 'de'], codes)).toBeNull();
    expect(suggestedLanguage([], codes)).toBeNull();
  });
});
