# Dr. Rakshith N — Personal Website

A Jekyll site for GitHub Pages. GitHub builds it automatically, so you don't need to install anything.

## Put it online (one time)

1. Sign in to GitHub and create a **public** repository named exactly `YOUR-USERNAME.github.io`.
2. Click **Add file → Upload files**, drag in **everything inside this folder** (not the folder itself), and click **Commit changes**.
   - Make sure the folders starting with `_` (`_config.yml`, `_layouts`, `_posts` …) are uploaded too.
3. Go to **Settings → Pages** and set *Source: Deploy from a branch*, *Branch: main / (root)*. Save.
4. Wait 1–2 minutes. The site is live at `https://YOUR-USERNAME.github.io`.
5. Open `_config.yml` and set `url:` to that address. Fill in your Scholar, ORCID and LinkedIn links.

If the build fails, the **Actions** tab shows the error message.

## Adding content (edit directly on github.com)

| To add… | Create a file in… | File name example |
|---|---|---|
| An insight (tutorial / tool guide) | `_posts/` | `2027-01-05-ns3-simulator-basics.md` (date in the name is required) |
| A dataset card | edit `_data/datasets.yml` | — |
| A paper | edit `_data/publications.yml` | — |
| PDFs, photo, CV | `assets/files/` | `cv.pdf`, `photo.jpg` |

The easiest way: open an existing sample file, copy everything, create a new file and change the content. Every file starts with a header like this:

```
---
title: "NS-3 Simulator: Getting Started"
category_name: "Tools"     # Tools or Tutorials: decides the Insights section
description: "One line that appears in Google results and on the listing page."
tags: [Java, OOP]
---
```

The rest is written in Markdown: `## Heading`, `**bold**`, `- bullet`, and code inside triple back-ticks.

## Custom domain (later)

1. Buy the domain (e.g. `rakshithn.in`).
2. In **Settings → Pages → Custom domain**, enter it and save. GitHub adds a `CNAME` file.
3. At your registrar, add these DNS records:
   - `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` record for `www` → `YOUR-USERNAME.github.io`
4. Once it's verified, tick **Enforce HTTPS**, and change `url:` in `_config.yml` to the new domain.

## Get found on Google

1. Go to Google Search Console and add your site.
2. Submit `https://YOUR-SITE/sitemap.xml`. The sitemap is generated automatically.
3. Optionally create a Google Analytics 4 property and put its ID in `google_analytics:` in `_config.yml`.

## Teaching notes, lab programs and the Computer Networks course page

These are kept in `_saved_for_later/` and are not published. To bring them back, ask for them to be restored (they need the `collections:` settings re-added to `_config.yml`).
