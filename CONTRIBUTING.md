# Contributing

Thanks for helping improve vietqr-ts.

## Getting started

```sh
npm install
npm test
npm run typecheck
npm run lint
npm run format:check
```

All of these run in CI on Ubuntu and Windows with Node.js 18, 20 and 22, and
every check has to pass before a pull request is merged.

## Guidelines

* Keep the library free of runtime dependencies.
* Add tests for every behaviour change. Test payloads must be built by hand
  from the specification (see `test/helpers.ts`); please do not paste QR
  strings taken from real accounts or from private sources.
* Use documentation values in examples: `example.com` / `example.test`
  domains and obviously fake account numbers such as `0123456789`.
* Do not edit `src/banks-data.json` by hand: run `npm run update-banks`, which
  regenerates it from the public VietQR list.
* Add an entry under `## [Unreleased]` in `CHANGELOG.md`.

## Reporting bugs

Open an issue with the payload (with any real account numbers replaced), the
result you expected and what you got.
