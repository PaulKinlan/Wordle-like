// Errors and CSP reports that come from something other than our own code:
// browser extensions, a browser's own scripts (Firefox for iPhone's
// find-in-page, Safari's HTML decoder) and scripts injected into the page.
// They can't be fixed here, so they're dropped before they reach the
// dashboard and hide the errors that can.

/** Where a script came from, if it's a browser extension or the browser itself. */
const FOREIGN_SOURCE = /^(user-script:|moz-extension:|chrome-extension:|safari-(web-)?extension:|webkit-masked-url:|extension:)/;

export function isForeignSource(source: string | null | undefined): boolean {
  return !!source && FOREIGN_SOURCE.test(source.trim());
}

/**
 * An error event with nothing to go on: "Script error." is what browsers
 * report for a script from another origin (an extension, an injected script).
 * Ours are all same-origin, so they always come with a file and line.
 */
export function isOpaqueError(message: string | null | undefined, file: string | null | undefined): boolean {
  return /^(Uncaught )?Script error\.?$/i.test((message ?? '').trim()) && !file;
}

/** A stack whose first frame isn't in a file: code injected into the page (eval'd, an extension wrapper). */
export function isInjectedStack(stack: string | null | undefined): boolean {
  const first = (stack ?? '').split('\n').find((l) => /^\s*at\s/.test(l) || /@/.test(l));
  // The location, not the function name: "at Foo.<anonymous> (/assets/x.js:1:2)" is ours.
  return !!first && /(\(|@|at )<anonymous>:\d|\(eval |^\s*at eval /.test(first);
}

/**
 * A CSP violation report (from the browser's Reporting API) that isn't ours.
 * The page has no inline scripts or styles, no eval and one Trusted Types
 * policy ('sw'), so an inline block, an eval or another policy is always
 * something injected into the page.
 */
export function isForeignViolation(body: Record<string, unknown>): boolean {
  const pick = (...keys: string[]) => {
    for (const k of keys) if (typeof body[k] === 'string') return body[k] as string;
    return '';
  };
  const blocked = pick('blockedURL', 'blocked-uri');
  const directive = pick('effectiveDirective', 'effective-directive', 'violatedDirective', 'violated-directive');
  const source = pick('sourceFile', 'source-file');
  const sample = pick('sample', 'script-sample');
  if (isForeignSource(source) || isForeignSource(blocked)) return true;
  // Unless our own bundle did it: that's a real regression worth seeing.
  const ours = /(^|\/)assets\/[^/]+\.js/.test(source);
  if ((blocked === 'inline' || blocked === 'eval') && !ours) return true;
  if (directive === 'trusted-types' && sample !== 'sw') return true;
  return false;
}
