# Matt Mike home base

Static site served by GitHub Pages from the `main` branch. No build step.

- `index.html` is the homepage, `partnerships.html` is the brand page, `resources.html` is the recommended resources page.
- `css/site.css` holds the shared design system and `js/site.js` the shared behaviour (menu, signup, motion, and the code that fills each page).
- All three pages read their content from `data/site.json`: follower counts, featured posts, courses, brand logos, partnership examples, audience numbers, newsletter issues and affiliate links. Edit that file to change what the pages show.
- **Latest video:** the player embeds the channel's long-form uploads playlist, so it always plays the newest video. `scripts/update-videos.mjs`, run by the GitHub Action every Friday, refreshes the video titles in `data/site.json`. Thumbnails fall back to YouTube's own when a local one is missing. If YouTube's feed can't be read, the job leaves the list alone, and the weekly tracker update below adds any new video it missed.
- **Numbers and newsletter issues:** these come from the "Social Media Tracker" Google Sheet. A weekly scheduled task exports the sheet and runs `python3 scripts/update-from-tracker.py <tracker.xlsx>`, which updates follower counts (from the sheet's Totals tab), LinkedIn impressions for the year, YouTube channel views, the numbers on featured posts and partnership videos, and the three newest newsletter issues. It skips any value that is missing or looks wrong and never touches anything else. For an update between the weekly runs, add `--live=linkedin=<count>` (or `youtube`, `substack`, `instagram`) with a follower count read from the platform just now. A count is never lowered by a sheet value older than the site's last update. Issues older than about four months are not shown as "latest". In a new year the site keeps showing last year's LinkedIn impressions until the new year's total passes one million.
- **Platform tags:** a platform in `socials` can carry a `tag`, such as `"tag": "New platform"` on Instagram. The tag shows under that platform's number on the homepage and the brand page. Delete the line to remove it.
- **"New" markers:** the site remembers each visitor's last visit in their own browser and marks videos and issues published since then.
- **Newsletter signup:** the email forms open the Substack subscribe page with the address filled in.
- **Motion:** all animation is switched off for visitors who have "reduce motion" turned on.
