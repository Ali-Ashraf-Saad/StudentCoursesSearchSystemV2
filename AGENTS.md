# SCgithubV2.1 — Agent Guidelines

## Project context

- This is an Arabic RTL PHP/HTML/JavaScript/Python student-courses portal.
- Public pages: `/`, `/courses`, `/gpa`, `/qa`; protected dashboard: `/stats`.
- Shared frontend tokens live in `assets/css/variables.css`; shared foundation and
  navigation live in `assets/css/base.css` and `assets/css/nav.css`.
- Use Cairo, the existing dark palette, RTL layout, and the established card/button
  language. Avoid introducing a separate visual system for one page.

## Safety and data preservation

- Never delete, reset, rewrite Git history, or remove tracked data without explicit
  user approval.
- Treat `config.php`, `data/`, `txtData/`, `foldersData/`, and
  `counterFiles/logs/` as sensitive or operational data. Preserve user settings,
  especially the real admin password hash.
- Do not commit secrets, student PII, generated logs, caches, `__pycache__`, or
  local configuration.
- `codePyData/RUN.sh YEAR_TERM` deletes and regenerates outputs for that term.
  Explain this before running it and back up outputs when testing.

## Security conventions

- Keep clean URLs and both protection layers: `.htaccess` for Apache and
  `router.php` for PHP's built-in server.
- Keep stats mutations POST-only and CSRF-protected; preserve JSON error responses.
- Stats authentication is password-only HTTP Basic Auth; the username is ignored.
- Keep sensitive paths blocked and do not use `robots.txt` as access control.
- Validate external URLs before rendering links. Empty URLs must not become the
  site origin.
- Do not weaken CSP, headers, rate limits, or escaping to make a test pass.

## Change and test workflow

- Inspect existing code and user changes before editing; keep changes focused.
- Reuse shared CSS variables and `nav.css`; bump asset query versions after
  frontend changes when browser caching could hide the change.
- Preserve accessibility: semantic controls, labels, keyboard focus, RTL, and
  reduced-motion support.
- After PHP changes run `php -l` on affected PHP files; after Python changes run
  `python3 -m py_compile` on affected scripts; run `git diff --check`.
- For UI changes, test desktop and mobile when possible and verify console errors.
- Update `README.md` when paths, commands, features, security behavior, or data
  workflow changes.
