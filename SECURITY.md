# Security and privacy

## Privacy model

AC Pixel Studio processes uploaded images entirely in the browser. It does not
upload source images, projects, or exports to an application server. Project
files are only read when the user explicitly selects one.

## Supported version

Security fixes are applied to the latest code on the `main` branch until a
formal release policy is established.

## Reporting a vulnerability

Do not publish sensitive vulnerability details in a public issue. Use the
repository owner's GitHub security advisory form after the repository is
published. Include reproduction steps, affected browsers, and the expected
impact. A repository-specific contact can be added after ownership is
confirmed.

## Untrusted input

Uploaded images and project files are treated as untrusted local input.
Project imports enforce size, format version, grid dimensions, game palette,
mask geometry, and color-count limits before changing editor state.
