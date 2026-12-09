import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getInitials,
  isSafeAvatarSrc,
  MAX_AVATAR_FILE_BYTES,
  validateAvatarFile,
} from './avatar';

test('getInitials extracts clean clinical initials and strips honorific prefixes', () => {
  assert.equal(getInitials('Sunita Kaur'), 'SK');
  assert.equal(getInitials('Dr. R. Malhotra'), 'RM');
  assert.equal(getInitials('Dr. Kavita Sharma'), 'KS');
  assert.equal(getInitials('Priya'), 'PR');
  assert.equal(getInitials('   '), 'SB');
});

test('isSafeAvatarSrc allows valid https URLs and raster base64 images while blocking XSS/SVG vectors', () => {
  assert.equal(isSafeAvatarSrc('https://lh3.googleusercontent.com/a/avatar123'), true);
  assert.equal(isSafeAvatarSrc('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeAvatarSrc('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeAvatarSrc('data:image/webp;base64,UklGRh4='), true);

  // Reject unsafe schemes and SVG payloads
  assert.equal(isSafeAvatarSrc('javascript:alert(1)'), false);
  assert.equal(isSafeAvatarSrc('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeAvatarSrc('http://example.com/photo.jpg'), false);
  assert.equal(isSafeAvatarSrc(''), false);
  assert.equal(isSafeAvatarSrc(null), false);
});

test('validateAvatarFile enforces image MIME allowlist and 5 MB max size', () => {
  assert.deepEqual(validateAvatarFile({ type: 'image/jpeg', size: 120_000 }), { ok: true });
  assert.deepEqual(validateAvatarFile({ type: 'image/png', size: 500_000 }), { ok: true });
  assert.deepEqual(validateAvatarFile({ type: 'image/webp', size: 50_000 }), { ok: true });

  const svgRes = validateAvatarFile({ type: 'image/svg+xml', size: 1024 });
  assert.equal(svgRes.ok, false);

  const emptyRes = validateAvatarFile({ type: 'image/png', size: 0 });
  assert.equal(emptyRes.ok, false);

  const largeRes = validateAvatarFile({ type: 'image/jpeg', size: MAX_AVATAR_FILE_BYTES + 1 });
  assert.equal(largeRes.ok, false);
});
