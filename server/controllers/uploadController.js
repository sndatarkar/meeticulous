const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { canCommunityUpload } = require('../middleware/communityGate');
const { supabase: supabaseFiles } = require('../services/storage/productFiles');
const r2Store = require('../services/storage/r2Store');
const { isFeatureEnabled } = require('../services/featureFlags');
const { inOwnFolder } = require('../utils/storageKey');

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_FOLDERS = ['profiles', 'covers', 'services', 'branding', 'products', 'community', 'push'];

// Content-based image detection via magic bytes — the client-supplied mimetype
// and filename extension are both attacker-controlled, so they are never
// trusted. Rejects SVG/HTML/polyglots that could execute if served inline.
const sniffImage = (buf) => {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: '.jpg', mime: 'image/jpeg' };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: '.png', mime: 'image/png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: '.webp', mime: 'image/webp' };
  return null;
};

// Allowed product-file extensions. The extension is checked AND the content is
// sniffed — both must agree, so a renamed .exe -> .pdf is rejected.
const PRODUCT_EXT_ALLOWLIST = [
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
  'zip', 'epub', 'mp3', 'png', 'jpg',
];

// Magic-byte families. We sniff the byte signature and return the broad family
// it belongs to; we then require the declared extension to be a member of that
// family. This stops content/extension spoofing without parsing each format.
//   %PDF                -> pdf
//   PK\x03\x04          -> zip container: zip, epub, docx, pptx, xlsx
//   D0 CF 11 E0 ...     -> OLE compound: legacy doc, ppt, xls
//   ID3 / 0xFF 0xFB     -> mp3
//   89 50 4E 47         -> png
//   FF D8 FF            -> jpg
const sniffProductFile = (buf, ext) => {
  if (!buf || buf.length < 4) return null;
  const b = buf;
  const ascii = (start, end) => b.toString('ascii', start, end);

  let family = null;
  if (ascii(0, 4) === '%PDF') {
    family = ['pdf'];
  } else if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    family = ['zip', 'epub', 'docx', 'pptx', 'xlsx'];
  } else if (
    b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0
  ) {
    family = ['doc', 'ppt', 'xls'];
  } else if (ascii(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) {
    family = ['mp3'];
  } else if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    family = ['png'];
  } else if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    family = ['jpg', 'jpeg'];
  }

  if (!family) return null;
  if (!family.includes(ext)) return null;
  return { ext };
};

// POST /api/upload/image
// Accepts multipart/form-data with field "image"
// Returns { url: 'https://...' }
const uploadImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file provided' });

    const { size, buffer } = req.file;

    // Authorization: only vendors (hosts) and admins may upload — stops a guest
    // account being used as free file hosting. Admin sessions (req.admin) pass.
    // Exception: folder=community lets any logged-in account attach images to
    // community posts (guests included) under the same rule as community writes
    // (community + community_writes flags, or early access/staff) unless
    // community-banned; otherwise the normal host check applies.
    // The file-content, size and folder allowlist checks below still apply.
    let communityUpload = false;
    if (req.query.folder === 'community' && req.user?.id) {
      communityUpload = await canCommunityUpload(req.user.id).catch(() => false);
    }
    if (!req.admin && !communityUpload) {
      const { data: prof } = await supabaseAdmin
        .from('profiles').select('is_host, role').eq('id', req.user?.id).maybeSingle();
      if (!prof || !(prof.is_host || prof.role === 'host')) {
        return res.status(403).json({ message: 'Only hosts can upload images.' });
      }
    }

    if (size > MAX_SIZE_BYTES) {
      return res.status(400).json({ message: 'File size must be under 5MB' });
    }

    // Validate by CONTENT, not the (spoofable) client mimetype/extension.
    const sniffed = sniffImage(buffer);
    if (!sniffed) {
      return res.status(400).json({ message: 'File content is not a valid JPG, PNG, or WEBP image.' });
    }

    // Allowlist the destination folder so a crafted ?folder= cannot place files
    // outside the intended prefixes within the bucket.
    const folder = ALLOWED_FOLDERS.includes(req.query.folder) ? req.query.folder : 'uploads';
    const uploaderId = req.user?.id || req.admin?.id || 'admin';
    // Random suffix prevents predictable-key overwrite (upsert is on).
    const filename = `${folder}/${uploaderId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${sniffed.ext}`;

    // Upload to Supabase Storage (bucket: 'images')
    const { data, error } = await supabaseAdmin.storage
      .from('images')
      .upload(filename, buffer, {
        contentType: sniffed.mime,
        upsert: true,
      });

    if (error) {
      return safeError(res, error, 500, 'Image upload failed. Please try again.');
    }

    // Get public URL
    const { data: { publicUrl } } = supabaseAdmin.storage
      .from('images')
      .getPublicUrl(filename);

    res.json({ url: publicUrl });
  } catch (error) {
    console.error('uploadImage error:', error);
    safeError(res, error);
  }
};

// Shared by both product upload paths, so their rules and messages cannot drift apart.
const TYPE_MESSAGE = 'File type not supported. Allowed: PDF, DOC(X), PPT(X), XLS(X), ZIP, EPUB, MP3, PNG, JPG.';
const CONTENT_MESSAGE = 'File content is not a valid file of the declared type.';
const UPLOAD_FAILED = 'File upload failed. Please try again.';

// Authorization: only vendors (hosts) and admins may upload.
const mayUploadProducts = async (req) => {
  if (req.admin) return true;
  const { data: prof } = await supabaseAdmin
    .from('profiles').select('is_host, role').eq('id', req.user?.id).maybeSingle();
  return !!prof && !!(prof.is_host || prof.role === 'host');
};

// The extension of a name or key when it is an allowed one, else null.
const productExt = (name) => {
  const ext = typeof name === 'string' ? name.toLowerCase().split('.').pop() : '';
  return PRODUCT_EXT_ALLOWLIST.includes(ext) ? ext : null;
};

const uploaderId = (req) => req.user?.id || req.admin?.id || 'admin';

const newProductKey = (req, ext) =>
  `products/${uploaderId(req)}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

// POST /api/upload/product-file
// Accepts multipart/form-data with field "file"
// Returns { url, name, size }
const uploadProductFile = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file provided' });

    const { size, buffer, originalname } = req.file;

    if (!(await mayUploadProducts(req))) {
      return res.status(403).json({ message: 'Only vendors can upload files.' });
    }

    if (size > MAX_SIZE_BYTES) {
      return res.status(400).json({ message: 'File size must be under 5MB' });
    }

    const ext = productExt(originalname);
    if (!ext) return res.status(400).json({ message: TYPE_MESSAGE });

    // Validate by CONTENT, not the (spoofable) client extension/mimetype.
    const sniffed = sniffProductFile(buffer, ext);
    if (!sniffed) return res.status(400).json({ message: CONTENT_MESSAGE });

    const key = newProductKey(req, sniffed.ext);

    // The store saves every file as an `attachment` download with a generic type,
    // never the spoofable client mimetype. Defense-in-depth: the magic-byte
    // allowlist already rejects HTML/SVG, but this guarantees even a future
    // allowlisted type can't be served as an inline/active document.
    // This path always saves to Supabase; R2 is only reached through start/finish below.
    try {
      await supabaseFiles.put(key, buffer);
    } catch (error) {
      return safeError(res, error, 500, UPLOAD_FAILED);
    }

    res.json({ url: supabaseFiles.urlFor(key), name: originalname, size });
  } catch (error) {
    console.error('uploadProductFile error:', error);
    safeError(res, error);
  }
};

// ── Direct upload to R2: options -> start -> browser PUT -> finish ───────────
const DIRECT_MAX_BYTES = 100 * 1024 * 1024;
const EDITOR_MAX_BYTES = 2 * 1024 * 1024; // what the editor allows on the path above
const UPLOAD_LINK_SECONDS = 15 * 60;
const INCOMING = 'incoming/'; // unchecked uploads; a bucket rule removes leftovers after a day
const DIRECT_SIZE_MESSAGE = 'File size must be under 100 MB';
const REFRESH_MESSAGE = 'Please refresh the page and try again.';
const NOT_FOUND_MESSAGE = 'Upload not found. Please try again.';

const isDirectSize = (size) => Number.isInteger(size) && size >= 1 && size <= DIRECT_MAX_BYTES;

// The R2 store when new uploads should go there, else null.
const directStore = async () => {
  const r2 = r2Store();
  return r2 && (await isFeatureEnabled('r2_product_files')) ? r2 : null;
};

// GET /api/upload/product-file/options
const productFileOptions = async (req, res) => {
  const direct = !!(await directStore());
  res.json({ direct, max_bytes: direct ? DIRECT_MAX_BYTES : EDITOR_MAX_BYTES });
};

// POST /api/upload/product-file/start  { name, size } -> { key, url, headers }
const startProductFile = async (req, res) => {
  try {
    const r2 = await directStore();
    if (!r2) return res.status(409).json({ message: REFRESH_MESSAGE });
    if (!(await mayUploadProducts(req))) {
      return res.status(403).json({ message: 'Only vendors can upload files.' });
    }
    const { name, size } = req.body || {};
    if (!isDirectSize(size)) return res.status(400).json({ message: DIRECT_SIZE_MESSAGE });
    const ext = productExt(name);
    if (!ext) return res.status(400).json({ message: TYPE_MESSAGE });

    const key = `${INCOMING}${newProductKey(req, ext)}`;
    const { url, headers } = await r2.uploadUrl(key, size, UPLOAD_LINK_SECONDS);
    res.json({ key, url, headers });
  } catch (error) { safeError(res, error, 500, UPLOAD_FAILED); }
};

// POST /api/upload/product-file/finish  { key } -> { url, size }
// Everything is read from the stored file, nothing else from the browser. The final key
// never has an upload link, so a file cannot be swapped once it was checked. This does not
// look at the switch: an upload that already started may finish.
const finishProductFile = async (req, res) => {
  try {
    const r2 = r2Store();
    if (!r2) return res.status(409).json({ message: REFRESH_MESSAGE });

    const { key } = req.body || {};
    const finalKey = typeof key === 'string' && key.startsWith(INCOMING) ? key.slice(INCOMING.length) : '';
    const ext = productExt(finalKey);
    if (!ext || !inOwnFolder(finalKey, uploaderId(req))) {
      return res.status(400).json({ message: NOT_FOUND_MESSAGE });
    }

    // The answer for an upload another finish call already completed, else null.
    // Only a checked file gets a final key.
    const finished = async () => {
      const done = await r2.head(finalKey);
      return done && isDirectSize(done.size) ? { url: r2.urlFor(finalKey), size: done.size } : null;
    };

    const file = await r2.head(key);
    if (!file) {
      // Finished before: a lost reply, or finish pressed twice.
      const done = await finished();
      return done ? res.json(done) : res.status(400).json({ message: NOT_FOUND_MESSAGE });
    }
    if (!file.etag) throw new Error('r2 head gave no etag');

    const refuse = async (message) => {
      await r2.remove([key]);
      return res.status(400).json({ message });
    };
    if (!isDirectSize(file.size)) return await refuse(DIRECT_SIZE_MESSAGE);
    // On an error the temporary file stays: a copy that timed out may still have worked,
    // and the host can press finish again. Two finish calls can overlap, so a failed read
    // or copy still succeeds when the final file is there.
    try {
      if (!sniffProductFile(await r2.firstBytes(key, 16, file.etag), ext)) return await refuse(CONTENT_MESSAGE);
      await r2.copy(key, finalKey, file.etag);
    } catch (error) {
      const done = await finished().catch(() => null);
      if (!done) throw error;
      return res.json(done);
    }
    await r2.remove([key]); // best effort, never throws
    res.json({ url: r2.urlFor(finalKey), size: file.size });
  } catch (error) { safeError(res, error, 500, UPLOAD_FAILED); }
};

module.exports = {
  uploadImage, uploadProductFile, sniffProductFile, sniffImage,
  productFileOptions, startProductFile, finishProductFile,
};
