# Convert

Change many files to another format, or make them smaller — safely, right in the browser.

- **Photos**: JPG, iPhone HEIC, PNG, WebP, GIF, BMP, TIFF, AVIF, SVG, ICO → JPG, PNG, WebP, BMP, TIFF, GIF, PDF
- **Videos**: MP4, MOV, MKV, WebM, AVI, … → MP4, MOV, MKV, WebM, AVI, GIF, MP3, WAV
- **Audio**: MP3, WAV, FLAC, OGG, M4A, Opus, AIFF, WMA
- **Documents**: TXT, Markdown, HTML, CSV, TSV, JSON, Word .docx → TXT, MD, HTML, CSV, TSV, JSON, PDF

Convert a whole folder at once (mixed formats too), pick a quality and a size, pause or stop at any
time, and see what was saved at the end. Photo details (date taken, camera, location) are kept.

Nothing is uploaded. In Chrome or Edge the new files are saved straight into your folder; other
browsers get one ZIP download. Originals are kept unless you choose otherwise, and an original is only
ever deleted after its new file has been saved and checked.

## Hosting

It's a static site: upload the folder as it is to Netlify, Cloudflare Pages or any static host.

Helper libraries (ffmpeg.wasm, libheif, jsPDF, mammoth) are loaded from jsDelivr only when needed and
are verified with integrity hashes.
