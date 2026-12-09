# Security

## Scope

The converter page is static HTML, CSS and JavaScript. It makes no network requests, sets no cookies, and stores nothing. All conversion runs in the visitor's browser.

`scripts/jev-validate.mjs` is a maintainer-only script that calls the TypeSafe API with a key from the environment or the macOS Keychain. It never prints or stores the key, and it isn't served by the site.

## Reporting

Report a vulnerability privately with the "Report a vulnerability" link on this repository's Security tab (private vulnerability reporting is enabled). Please don't open a public issue for security reports.
