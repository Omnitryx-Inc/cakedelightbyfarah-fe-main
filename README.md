# cakedelightbyfarah-fe-main
Official codebase for the Cake Delight by Farah website. Jekyll, hosted on GitHub Pages.

## Where things live
- `pages/` one file per page
- `_data/gallery.yml` gallery photos, grouped by collection
- `_data/testimonials.yml` client testimonials
- `_data/flavours.yml` flavours, plus the colours used by the cake slice illustration
- `assets/images/cutouts/` cakes with the background removed

## Links and images
The site can be served from a project path, so every internal path goes through `relative_url`.

## Launch checklist
1. In `_config.yml` set `url` to `https://www.cakedelightbyfarah.ca` and `staging` to `false` (staging adds a noindex tag).
2. Set the custom domain in the repo's Pages settings.
3. Update the sitemap URL in `robots.txt`.
