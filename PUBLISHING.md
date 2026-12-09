# DSDD blog publishing (assisted trigger)

How an approved blog in the Content Marketing AIOS Airtable base
(`appLm4Zgt3H2vxKdj`, table **Generated Content**) gets onto doggyseedoggydo.com.
There is **no fully-automatic** blog path — the site is a Node generator and
GitHub pushes use Morgan's per-session token. Social pins auto-publish via the
Metricool worker; **blogs go through this routine instead.**

## The trigger
1. **Approve in Airtable.** Set a `Content Type = Blog`, `Brand = Doggy See, Doggy Do`
   record's **Approval Status = Approved**. (Do NOT set blogs to "Ready to Push" —
   that's the Metricool social path and a blog will just fail there.)
2. **Run the routine** (Claude, assisted):
   - Pull Approved DSDD blogs from Airtable (Generated Copy carries SEO Title,
     Slug, Meta Description, Hook, then body).
   - Convert each into the site's HTML (`<p class="lead">` intro, `<h2>` sections,
     `<ul>`, wire "Related:" mentions to real `/blog/<slug>/` links) and normalize
     to **US English** (source copy often comes back British/AU + Celsius).
   - Set `reuseImg` to the closest tag image as a stand-in hero. Since 2026-12-08 the article's
     own Reel replaces it: the DSDD reels runner crops a still and `claude-memory/tools/dsdd-hero-sync.mjs`
     adds it to `build/hero-overrides.json`. Do not hand-pick heroes here; `imageFrom` stays for a
     picture Morgan has approved.
   - Write these into a manifest and run the injector (below).
   - Push to GitHub with Morgan's token (see [[github-powershell]] skill).
   - Write the live URL back to Airtable `Publishing Link` and set
     `Approval Status = Published`.

## The injector — `add-blogs.mjs`
Safely APPENDS posts to the three index-aligned lists (`blogPosts` + `postBodies`
in `build/source.html`, `SLUGS` in `build.mjs`), adds the `.blog-img-<name>` CSS
class, places the image, and runs `build.mjs`. Idempotent (skips existing slugs).

```
node add-blogs.mjs <manifest.json>          # inject + build
node add-blogs.mjs <manifest.json> --no-build
```

Manifest = JSON array; per-post fields: `slug, title, excerpt, tag, date, read,
emoji, img, bodyHtml`, plus optional `imageFrom` (copy a file to images/<img>.jpg)
or `reuseImg` (reuse an existing image name). `tag` must be one of:
Training, Nutrition, Health, Puppies, Seniors, Gear, Grooming.
`bodyHtml` must not contain a backtick or `${`.

A worked example (the two July 2026 blogs) lives in
`../dsdd-blog-staging/build-manifest.mjs` — it builds the manifest in readable JS
so you never hand-escape HTML.

## After building
- `node build.mjs` regenerates all pages + `sitemap.xml`.
- Commit `build/source.html`, `build.mjs`, `add-blogs.mjs`, the new
  `blog/<slug>/`, `images/<name>.jpg`, and every regenerated page, then push to
  `morgomess/doggyseedoggydo-website-files` (branch `main`). GitHub Pages serves it.
