**Open a page from the chat**

Your agent saved a report as `weekly.html`. Type `/view weekly.html` to see it in Lobi, even if another viewer handles HTML links. For a running app, tap its localhost link or type `/view localhost:3000`.

**Use the whole screen**

Tap **Full screen** beside the address. Tap **×** to return. Switching views runs the page scripts again. Only open pages you trust.

**Read a PDF**

Install Poppler on the computer and type `/view report.pdf`. Lobi loads pages as you scroll.

If the viewer picker stalls on a large PDF, open a small PDF first. Choose **Lobi**, check **Don't ask me again** and tap **Use**. Then reopen the large PDF.

**Video**

With FFmpeg and ffprobe on your computer, try `/view clips/demo.mp4`. Lobi uses the built-in video controls. Devices without Media Source support download the prepared MP4 first (up to 128 MiB).

**When do I need a tunnel?**

Viewing in Paseo uses your existing connection. Only **Browser** needs cloudflared on your computer. It sends a one-time copy through Cloudflare. Keep private pages inside Paseo.
