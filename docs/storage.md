# File storage

## Which bucket holds what

| Bucket | Where | Access | Holds |
|---|---|---|---|
| `images` | Supabase | public | profile, cover, listing, blog and community images |
| `products` | Supabase | private | paid product files |
| R2 product bucket (`R2_PRIVATE_BUCKET`) | Cloudflare R2 | private | paid product files uploaded while the switch is on |
| `community-private` | Supabase | private | members-only post photos |
| `kyc` | Supabase | private | KYC and host documents |
| `support` | Supabase | private | support chat attachments |
| `gst-exports` | Supabase | private | GST export files |
| `intel-archive` | Supabase | private | archived analytics days |

Only product files can go to R2. Buyers download through a signed link that lasts 60 seconds, and the file always downloads as an attachment. The server checks that the file exists before it signs the link, so a missing file does not use up a download. `products.file_url` records where each file is, so files in Supabase and in R2 work side by side.

## How product uploads work

The editor asks `GET /api/upload/product-file/options` which way to upload.

- **Switch off** (the default), or R2 not set up: the file goes through the API to the `products` bucket. The editor allows 2 MB.
- **Switch on:** up to 100 MB, straight from the browser to R2.
  1. `POST /api/upload/product-file/start` checks the host, file type and size, and returns a signed upload link, valid for 15 minutes, for a temporary `incoming/` key.
  2. The browser sends the file to that link.
  3. `POST /api/upload/product-file/finish` checks the stored file's size and content, copies it to its final key and removes the temporary one. Calling it again after a lost reply returns the finished file.

Code: `server/services/storage/`, `server/controllers/uploadController.js`, `client/src/pages/catalog/ProductEditor.jsx`.

## Switch and variables

- Feature flag: `r2_product_files` (**Admin → Features**, "Large product files (Cloudflare R2)"). It ships off and counts as off if it cannot be read. It controls new uploads only.
- Server variables: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`. R2 is used only when all four are set.

**Keep the four variables set for as long as any product file is in R2**, even with the switch off. Without them those files cannot be downloaded or removed.

## Bucket set-up

1. Create the bucket and keep it private (no public access, no public domain).
2. Add this CORS policy:

   ```json
   [
     {
       "AllowedOrigins": ["https://meeticulous.com", "https://www.meeticulous.com"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

3. Add a lifecycle rule that deletes objects with the prefix `incoming/` after 1 day. Apply it to that prefix only: everything outside it is a file someone may have bought.
4. Create an API token that can read and write objects in this bucket only, and set the four variables on the server.

The client's Content-Security-Policy (`client/vercel.json`) already allows `https://*.r2.cloudflarestorage.com`.

## Turn it on and test one product

1. Set up the bucket and variables, and deploy.
2. Turn on `r2_product_files`.
3. As a host on `https://meeticulous.com`, open a new product. The file field should say **max 100 MB**.
4. Upload a PDF over 2 MB. The percentage should rise, then the file name appears. Save the product.
5. Get it as a buyer and download it. The file should download and open.
6. Update the pages that state the 2 MB limit: `docs/help/selling-digital-products.md`, `docs/help/troubleshooting-and-errors.md`, `client/src/pages/features/DigitalProductsFeature.jsx`, `client/src/data/glossaryData.js` and `client/src/data/blogPosts.js`. Also update `client/src/pages/Privacy.jsx` and `client/src/pages/Security.jsx`, which name where files are stored and must name Cloudflare once the switch is on. Then reseed the help bot's knowledge base.

## Turn it off

Turn off `r2_product_files`. New uploads use the 2 MB path again. Files already in R2 stay downloadable as long as the four variables stay set. Put the 2 MB wording back on the pages above, but `Privacy.jsx` and `Security.jsx` keep naming Cloudflare while any file is still there.
