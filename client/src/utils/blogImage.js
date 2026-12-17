// Blog art is uploaded by server/scripts/setBlogImage.js as one WebP per width, named
// "<slug>-<hash>-<width>.webp"; the DB stores the 1600 one. Any other URL has no
// smaller copies, so it gets a plain src. Keep WIDTHS in step with that script.
const WIDTHS = [480, 720, 1080, 1600];

export const blogImageProps = (url, sizes) => (
  /-1600\.webp$/.test(url || '')
    ? {
        src: url,
        srcSet: WIDTHS.map((w) => `${url.replace(/-1600\.webp$/, `-${w}.webp`)} ${w}w`).join(', '),
        sizes,
      }
    : { src: url }
);
