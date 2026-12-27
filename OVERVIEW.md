**Another deployment just to try a button on your phone?**

Deploying every prototype to Vercel leaves you with test sites to clean up. **Keep the app running on your computer and tap its localhost link in mobile Paseo.** Lobi uses your existing Paseo connection to reach it.

**Same phone, same links**

We tested on an Android emulator with all plugins off, then with only Lobi enabled. Stock Paseo could expand a list inside an HTML file. The localhost link opened in the phone browser and the connection failed. With Lobi, the same address reached the PC server and we could save an order.

In the tour, a tap on the phone adds a test order. The server on the PC processes the request. A separate check on the PC confirms that the order count went from 1,284 to 1,285. No public URL or separate tunnel setup was needed.

**“File not found” again?**

Stray invisible characters at the ends of a path can break a mobile chat or Markdown link. If the original path is missing, Lobi checks the corrected path in the same workspace. When the file exists, you can open it without asking for a new link.

**Back to your desk for one checkbox?**

Tick a Markdown task on your phone. The change goes straight to the original file on your computer. If another editor changed the file, reopen it first.

**Too large to preview?**

Stock Paseo offered a download for our sample MP4. Lobi played the same file. On supported devices it buffers ahead to reduce pauses when streaming large videos. Install FFmpeg and ffprobe on your computer. Devices without Media Source support download the prepared MP4 first, up to 128 MiB.

**Tap a document or photo to open it**

Choose Lobi when asked. If the viewer picker stalls on a large PDF, set Lobi as the default with a small PDF first. Install Poppler on your computer for PDFs.

Preview Word (.docx), PowerPoint (.pptx) and Excel (.xlsx). Fonts and layout can differ from the original. Scroll through Excel, CSV and TSV rows. Read JSON as written or switch to a tree. Search code and logs.

Zoom in, swipe between photos and pull down to close. Your computer converts HEIC, HEIF and TIFF previews. Browse ZIP folders and preview supported pictures and text without extracting the archive. You can also play audio files.
