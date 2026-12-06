import { describe, expect, it } from 'vitest';
import { isForeignSource, isForeignViolation, isInjectedStack, isOpaqueError } from './noise';

describe('telemetry noise', () => {
  it('spots extension and browser scripts', () => {
    expect(isForeignSource('user-script:62')).toBe(true);
    expect(isForeignSource('moz-extension://abc/x.js')).toBe(true);
    expect(isForeignSource('https://letterle.app/assets/index.js')).toBe(false);
    expect(isForeignSource('')).toBe(false);
  });

  it('drops "Script error." only when there is no file', () => {
    expect(isOpaqueError('Script error.', '')).toBe(true);
    expect(isOpaqueError('Script error.', '/assets/index.js')).toBe(false);
    expect(isOpaqueError("TypeError: x is undefined", '')).toBe(false);
  });

  it('spots stacks that start in injected code', () => {
    expect(isInjectedStack('Error: Rejected\n    at ServiceWorkerContainer.<anonymous> (<anonymous>:572:449)\n    at /assets/index.js:12:2040')).toBe(true);
    expect(isInjectedStack('Error: boom\n    at /assets/index.js:11:11156')).toBe(false);
    expect(isInjectedStack(undefined)).toBe(false);
    expect(isInjectedStack('Error: boom\n    at HTMLButtonElement.<anonymous> (/assets/index-abc.js:5:47)')).toBe(false);
  });

  it('drops inline, eval and foreign Trusted Types reports, keeps the rest', () => {
    expect(isForeignViolation({ blockedURL: 'inline', effectiveDirective: 'style-src-elem' })).toBe(true);
    expect(isForeignViolation({ blockedURL: 'inline', effectiveDirective: 'style-src-elem', sourceFile: 'https://letterle.app/assets/index-abc.js' })).toBe(false);
    expect(isForeignViolation({ blockedURL: 'trusted-types-policy', effectiveDirective: 'trusted-types', sample: 'dompurify' })).toBe(true);
    expect(isForeignViolation({ blockedURL: 'trusted-types-policy', effectiveDirective: 'trusted-types', sample: 'sw' })).toBe(false);
    expect(isForeignViolation({ 'blocked-uri': 'https://evil.example/x.js', 'violated-directive': 'script-src-elem' })).toBe(false);
    expect(isForeignViolation({ blockedURL: 'trusted-types-sink', effectiveDirective: 'require-trusted-types-for', sourceFile: 'user-script:62' })).toBe(true);
  });
});
