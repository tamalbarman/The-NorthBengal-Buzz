/**
 * Shared input sanitization & validation helpers for Express routes.
 */

const sanitizeStr = (str, maxLength = 2000) => {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .slice(0, maxLength)
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
};

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

const isValidImageUrl = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/')) return true;
  if (DATA_IMAGE_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const isValidStatus = (status, allowed = ['pending', 'approved']) => {
  return typeof status === 'string' && allowed.includes(status);
};

module.exports = {
  sanitizeStr,
  isValidImageUrl,
  isValidStatus
};
