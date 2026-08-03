const express = require("express");
const axios = require("axios");
const cheerio = require("cheerio");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// Basic validation: only allow instagram.com URLs
function isValidInstagramUrl(url) {
  try {
    const u = new URL(url);
    return u.hostname.includes("instagram.com");
  } catch {
    return false;
  }
}

app.post("/api/extract", async (req, res) => {
  const { url } = req.body;

  if (!url || !isValidInstagramUrl(url)) {
    return res.status(400).json({ error: "Please provide a valid Instagram URL." });
  }

  try {
    // Fetch the public page HTML.
    // NOTE: Instagram frequently changes markup and may block server-side
    // requests without browser-like headers/cookies. This works only for
    // PUBLIC posts/reels and can break at any time.
    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: 10000,
    });

    const $ = cheerio.load(response.data);

    // Instagram embeds the video URL in an og:video meta tag for public posts
    const videoUrl =
      $('meta[property="og:video"]').attr("content") ||
      $('meta[property="og:video:secure_url"]').attr("content");

    const thumbnail = $('meta[property="og:image"]').attr("content");
    const title = $('meta[property="og:title"]').attr("content");

    if (!videoUrl) {
      return res.status(404).json({
        error:
          "Could not find a video on this page. It may be private, a carousel/photo post, or Instagram's markup has changed.",
      });
    }

    return res.json({ videoUrl, thumbnail, title });
  } catch (err) {
    return res.status(500).json({
      error: "Failed to fetch the Instagram page. It may be blocked, private, or rate-limited.",
      detail: err.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
