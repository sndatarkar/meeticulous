import React from 'react';
// CSS classes are lower case (.mt-btn--onbrand); lower-case the variant so "onBrand" matches.
const cx = (...a) => a.filter(Boolean).join(' ');
export function IconButton({ icon, label, variant = 'ghost', size = 'm', className, ...rest }) {
  return <button type="button" aria-label={label} title={label} className={cx('mt-btn mt-iconbtn', variant !== 'primary' && 'mt-btn--' + variant.toLowerCase(), size !== 'm' && 'mt-btn--' + size, className)} {...rest}>{icon}</button>;
}
