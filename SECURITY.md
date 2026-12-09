# Security

## Scope

The converter page is static HTML, CSS and JavaScript. It makes no network requests, sets no cookies, and stores nothing. All conversion runs in the visitor's browser.

`scripts/jev-validate.mjs` is a maintainer-only script that calls the TypeSafe API with a key from the environment or the macOS Keychain. It never prints or stores the key, and it isn't served by the site.

## Reporting

While this repository is private, report a vulnerability in the served page privately to the maintainer through https://github.com/snapsynapse. Once the repository is public, use the "Report a vulnerability" link on its Security tab. Please don't disclose security reports publicly.
