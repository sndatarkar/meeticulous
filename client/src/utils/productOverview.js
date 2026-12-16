import DOMPurify from 'dompurify';

// Older products store plain text. Preserve their line breaks and literal angle brackets.
export function overviewHtml(value = '') {
  if (!/<\/?[a-z][^>]*>/i.test(value)) {
    return value.replace(/&(?!(?:amp|lt|gt|nbsp|quot);)/g, '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/\r?\n/g, '<br>');
  }
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: ['p', 'br', 'div', 'strong', 'b', 'i', 'em', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'a'],
    ALLOWED_ATTR: ['href'],
  });
}

export function overviewText(value = '') {
  if (!/<\/?[a-z][^>]*>|&(?:amp|lt|gt|nbsp|quot);/i.test(value)) return value;
  return DOMPurify.sanitize(value.replace(/<br\s*\/?>|<\/(p|div|h2|h3|li)>/gi, ' '), {
    RETURN_DOM_FRAGMENT: true, ALLOWED_TAGS: [],
  }).textContent.trim();
}
