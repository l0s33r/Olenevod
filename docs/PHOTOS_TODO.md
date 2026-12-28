# Product photos — TODO

Completed: 19 of 21 items have real photos from freely accessible sources
(Wikimedia Commons CC BY/CC0/PD and Pexels). Files are in
`apps/web/public/demo/<slug>.jpg`, with attribution in
`apps/web/public/demo/ATTRIBUTION.md` and processing in `scripts/process-photos.mjs`.
The cooperative's official VK community (vk.com/public98396481) returns
CAPTCHA/418 without login, so branded photos were not fetched automatically.
They can be uploaded in `/admin` to replace the stock images.

Remaining photography: reindeer heart, soup bones (currently SVG placeholders),
and branded photos of every item at the next photo shoot.

## Photos to capture/replace

For each product (21 total, see catalog), take at least two shots:

1. Main: product on a neutral background (`#FBFBF9`/`#F2F1EC`), side lighting.
2. Detail: close-up of the cut/packaging, label with SKU and use-by date.

Also: homepage hero (tundra/reindeer herders' camp, no stock close-up portraits),
four shots for the "From tundra to kitchen" story, and a photo of a thermal
box during packing.

## Where to put photos

- Upload through `/admin` → Catalog → Upload product photo:
  converted to WebP with sharp; file stored in `apps/web/public/uploads`.
- After replacing many photos: run `npm run screenshots` to update README images.
- Attribution: third-party photos are not used; for any additional freely
  licensed images, record the author and license in this file next to the photo.
