# Matt Mike home base

Static site served by GitHub Pages from the `main` branch. No build step.

- `index.html` is the homepage, `partnerships.html` is the brand page, `resources.html` is the recommended resources page.
- `css/site.css` holds the shared design system and `js/site.js` the shared behaviour (menu, signup, motion, and the code that fills each page).
- All three pages read their content from `data/site.json`: follower counts, featured posts, courses, brand logos, partnership examples, audience numbers, newsletter issues and affiliate links. Edit that file to change what the pages show.
- **Latest video and newsletter:** the player embeds the channel's long-form uploads playlist, so it always plays the newest video. `scripts/update-videos.mjs`, run by the GitHub Action every Friday morning, refreshes the video titles and the latest newsletter issues in `data/site.json`. Thumbnails fall back to YouTube's own when a local one is missing. Newsletter issues older than about four months are not shown as "latest".
- **"New" markers:** the site remembers each visitor's last visit in their own browser and marks videos and issues published since then.
- **Newsletter signup:** the email forms open the Substack subscribe page with the address filled in.
- **Motion:** all animation is switched off for visitors who have "reduce motion" turned on.
