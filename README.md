# Chengjie Jiang Academic Homepage

This repository contains the source for Chengjie Jiang's academic homepage, built with the Academic Pages Jekyll template and intended for deployment at:

<https://ronniejiang.github.io>

## Local Preview

Use Ruby 3 or newer. The macOS system Ruby 2.6 is too old for the current GitHub Pages dependency stack.

```bash
bundle install
bundle exec jekyll serve
```

Then open <http://127.0.0.1:4000>.

The site includes profile information, publications, internship information, awards, and a downloadable CV.

## Publication metrics

Stars are rendered as native icons and text using GitHub's public API, with a
15-minute browser cache. If the request fails, the last cached value is retained;
without a saved value, an unavailable dash is shown.

The Pages workflow refreshes per-paper Google Scholar citation counts on each
deployment and every six hours (scheduled runs may be delayed by GitHub). Exact
normalized titles are matched against the author's public profile. Counts link to
the Scholar article; hover to see the last successful update time. Scholar's
estimated counts retain their asterisk. Unmatched papers have no citation badge.
If Scholar blocks a request, the latest deployed JSON is retained as a fallback.
This is periodic synchronization, not an instant Scholar API.

To refresh locally, run `python3 scripts/update_scholar_citations.py`.
