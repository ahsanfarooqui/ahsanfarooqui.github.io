# ahsanfarooqui.github.io

Source of my personal portfolio site, served with GitHub Pages at **https://ahsanfarooqui.github.io**.

It's a single static page (`index.html`) covering my experience, selected projects, education, certifications and contact links.

## Local preview

No build step is needed:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Deployment

GitHub Pages publishes the default branch automatically. `.nojekyll` makes Pages serve `index.html` as-is. `_config.yml` holds the site title and description.
