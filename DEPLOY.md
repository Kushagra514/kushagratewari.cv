# Putting kushagratewari.cv online

The site is static: `npm run build` writes everything to `dist/`. Any static host works. Two good options are below. Pick one.

## Option A: GitHub Pages (free, recommended)

1. Create a public repository, for example `Kushagra514/kushagratewari.cv`, and push this folder to its `main` branch.
   ```bash
   git init && git add . && git commit -m "Site"
   git branch -M main
   git remote add origin https://github.com/Kushagra514/kushagratewari.cv.git
   git push -u origin main
   ```
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The workflow in `.github/workflows/deploy.yml` builds and publishes on every push.
3. In **Settings → Pages → Custom domain**, enter `kushagratewari.cv`. (`public/CNAME` already says this.)
4. At Ola.cv, open the domain's **DNS** panel and add:

   | Type  | Name | Value                  |
   |-------|------|------------------------|
   | A     | @    | 185.199.108.153        |
   | A     | @    | 185.199.109.153        |
   | A     | @    | 185.199.110.153        |
   | A     | @    | 185.199.111.153        |
   | CNAME | www  | kushagra514.github.io. |

   Remove any other A or AAAA record on `@` (for example a parking page).
5. Wait for DNS (minutes to a few hours), then tick **Enforce HTTPS** in Settings → Pages.

## Option B: Vercel

1. Push the repository as above, then import it at vercel.com. Vercel detects Astro: build `npm run build`, output `dist`.
2. In the project: **Settings → Domains**, add `kushagratewari.cv` and `www.kushagratewari.cv`.
3. At Ola.cv, add:

   | Type  | Name | Value                 |
   |-------|------|-----------------------|
   | A     | @    | 76.76.21.21           |
   | CNAME | www  | cname.vercel-dns.com. |

   Vercel's Domains page shows the exact records it wants; if they differ, use those.

## Check it

- `https://kushagratewari.cv` loads, and the lamp flickers on.
- Paste the URL into a LinkedIn post draft: the preview should show the desk image (`public/og.jpg`).
- `https://kushagratewari.cv/sitemap.xml` lists seven pages.

## Working on it locally

```bash
npm install
npm run dev        # http://localhost:4321
npm run build && npm run preview
```


## Where things live

| What | File |
|---|---|
| Your name, links, toolkit, hackathons, "went the other way" notes | `src/data/site.ts` |
| Case studies (text, chart data) | `src/content/work/*.md` |
| Home page: gate, intro, the editor on the monitor, the side panels | `src/pages/index.astro`, `src/scripts/site.ts` |
| Career board pins (add dates to `when` once you have them) | `src/data/career.ts` |
| Colours and type | `src/styles/global.css` |
| The 3D desk: room and props, rain window, board, notebook and phone drawings | `src/scripts/desk/` |
| Sound: the lo-fi record, rain and key clicks, all made in the browser | `src/scripts/sound.ts` |

## Earlier versions

`versions/forest/` keeps the rainy-forest-and-cabin version and `versions/field/` the point-field version of the home page, each runnable on its own for comparison. Both stay on this machine and are not in the repository.
They share this project's packages and are not part of the site build.

```bash
npm --prefix versions/forest run dev -- --port 4322
npm --prefix versions/field run dev -- --port 4323
```
