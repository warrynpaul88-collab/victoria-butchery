import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalUrl,
  buildShareImageUrl,
  getSiteBaseUrl,
  normalizeSiteBaseUrl,
} from './siteConfig';

test('normalizeSiteBaseUrl strips trailing slashes and rejects non-HTTP(S) schemes', () => {
  assert.equal(
    normalizeSiteBaseUrl('https://victoriabutcheries.co.ke/'),
    'https://victoriabutcheries.co.ke'
  );
  assert.equal(
    normalizeSiteBaseUrl('  https://victoriabutcheries.co.ke/// '),
    'https://victoriabutcheries.co.ke'
  );
  assert.equal(normalizeSiteBaseUrl('javascript:alert(1)'), '');
  assert.equal(normalizeSiteBaseUrl('not-a-url'), '');
});

test('canonical and share image URL helpers use single configurable base URL cleanly', () => {
  const override = 'https://victoriabutcheries.co.ke/';
  assert.equal(getSiteBaseUrl(override), 'https://victoriabutcheries.co.ke');
  assert.equal(buildCanonicalUrl('/', override), 'https://victoriabutcheries.co.ke/');
  assert.equal(
    buildCanonicalUrl('/products', override),
    'https://victoriabutcheries.co.ke/products'
  );
  assert.equal(
    buildShareImageUrl('/assets/aistudio/hero.webp', override),
    'https://victoriabutcheries.co.ke/assets/aistudio/hero.webp'
  );
});
