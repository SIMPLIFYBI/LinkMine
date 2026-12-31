# Search Console Recrawl Checklist

Use this after deploying consultant URL/canonical updates.

## 1) Validate sitemap URL in production

- Open: `https://youmine.io/sitemap.xml`
- Confirm consultant URLs are slug-based (not UUID-based) where slug exists.

## 2) Submit sitemap in Google Search Console

- Go to Search Console for the `youmine.io` property.
- Navigate to **Indexing > Sitemaps**.
- Submit: `https://youmine.io/sitemap.xml`.

## 3) Request indexing for key URL samples

Submit representative pages from each pattern:

- Consultant profile page: `https://youmine.io/consultants/<slug>`
- Consultant portfolio page: `https://youmine.io/consultants/<slug>/portfolio`
- Directory page: `https://youmine.io/consultants`
- A landing page that links consultants: `https://youmine.io/landing/<slug>`

Use **URL Inspection > Request Indexing** for each sample.

## 4) Spot-check redirect behavior

For consultants with slugs:

- `https://youmine.io/consultants/<uuid>` should redirect to `https://youmine.io/consultants/<slug>`.
- `https://youmine.io/consultants/<uuid>/portfolio` should redirect to `https://youmine.io/consultants/<slug>/portfolio`.

## 5) Verify canonical tags

Inspect page source for:

- Profile canonical: `/consultants/<slug>`
- Portfolio canonical: `/consultants/<slug>/portfolio`

## 6) Monitor for 1-2 weeks

Track these in Search Console:

- **Pages** report: reduction in duplicate/canonical mismatch issues.
- **Performance** report: profile/portfolio page impressions and clicks.
- **Crawl stats**: steady crawl on consultant pages.

## 7) Re-run internal regression checker

From the project root run:

```bash
npm run seo:check-consultant-links
```

Fix any newly introduced id-based public profile links.

## 8) Keep checks enforced automatically

- CI: workflow at `.github/workflows/seo-consultant-links.yml` runs on PRs and `main` pushes.
- Local pre-commit hook:

```bash
npm run hooks:install
```

This configures `core.hooksPath` to `.githooks`, where `pre-commit` runs the consultant link checker.
