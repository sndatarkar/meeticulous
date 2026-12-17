/**
 * setBlogImage.js — give a blog post its image. Takes any PNG/JPG/WebP, makes one WebP
 * per width, uploads them and points the post at the 1600 one (pages pick the size that
 * fits the screen: client/src/utils/blogImage.js). Writes to the DB in .env.
 *
 *   node -r dotenv/config scripts/setBlogImage.js <slug> <image> [<slug> <image> …]
 *
 * Use a 3:2 image at least 1600px wide. Needs ffmpeg on PATH.
 * Needs no server deploy; the baked page picks it up on the next site build.
 */
const { execFileSync } = require('child_process');
const { createHash } = require('crypto');
const { readFileSync } = require('fs');
const { supabaseAdmin } = require('../config/supabase');

const WIDTHS = [480, 720, 1080, 1600];

const toWebp = (file, width) => execFileSync('ffmpeg', [
  '-v', 'error', '-i', file, '-vf', `scale=${width}:-1:flags=lanczos`,
  '-frames:v', '1', '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6', '-f', 'webp', 'pipe:1',
], { maxBuffer: 20 * 1024 * 1024 });

const widthOf = (file) => Number(execFileSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', file,
]).toString().trim());

async function setImage(slug, file) {
  if (widthOf(file) < 1600) throw new Error(`${file} is under 1600px wide`);
  const { data: post, error: readErr } = await supabaseAdmin.from('blogs').select('slug').eq('slug', slug).maybeSingle();
  if (readErr) throw readErr;
  if (!post) throw new Error(`no blog post "${slug}"`);

  // Content hash in the name: files are cached for a year, so a new image needs a new URL.
  const hash = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 8);
  const bucket = supabaseAdmin.storage.from('images');
  const sizes = [];
  let url;
  for (const w of WIDTHS) {
    const buf = toWebp(file, w);
    const key = `blog/${slug}-${hash}-${w}.webp`;
    const { error } = await bucket.upload(key, buf, { contentType: 'image/webp', cacheControl: '31536000', upsert: true });
    if (error) throw error;
    sizes.push(`${w}: ${Math.round(buf.length / 1024)} KB`);
    url = bucket.getPublicUrl(key).data.publicUrl; // ends on 1600
  }
  const { error } = await supabaseAdmin.from('blogs').update({ image: url }).eq('slug', slug);
  if (error) throw error;
  console.log('ok', slug, '|', sizes.join(', '));
}

async function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('dotenv_config_'));
  if (!args.length || args.length % 2) throw new Error('usage: setBlogImage.js <slug> <image> [<slug> <image> …]');
  for (let i = 0; i < args.length; i += 2) await setImage(args[i], args[i + 1]);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e.message || e); process.exit(1); });
