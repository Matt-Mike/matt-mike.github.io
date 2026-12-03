# Matt Mike home base

Static site served by GitHub Pages from the `main` branch. No build step.

- `index.html` is the homepage, `partnerships.html` is the brand page, `resources.html` is the recommended resources page.
- All three read their content from `data/site.json`: follower counts, featured posts, courses, brand logos, partnership examples, audience numbers and affiliate links. Edit that file to change what the pages show.
- **Latest video:** the player embeds the channel's long-form uploads playlist, so it always plays the newest video. `scripts/update-videos.mjs`, run by the GitHub Action every 6 hours, refreshes the video titles in `data/site.json`. Thumbnails fall back to YouTube's own when a local one is missing.
- **Newsletter signup:** the email forms open the Substack subscribe page with the address filled in.
