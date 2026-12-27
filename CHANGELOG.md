# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The monthly bank-table workflow no longer opens pull requests with the
  workflow token: it pushes a `data/banks-YYYYMM` branch and opens an issue
  with a compare link, so the repository does not need to let Actions create
  or approve pull requests.

## [0.1.1] - 2026-12-27

### Changed

- The bank table is now generated from the public VietQR bank list
  (https://api.vietqr.io/v2/banks) into `src/banks-data.json`. Compared with
  0.1.0 this corrects 14 short names (for example 970422 is now `MBBank`,
  970406 `Vikki`, 970414 `MBV`, 970454 `VietCapitalBank`), removes 970460,
  which the source does not list, adds 21 entries (digital banks, foreign bank
  branches and payment institutions) and replaces the English names with the
  names published by the source.
- `Bank` gains `code` and `swiftCode`.

### Added

- `findBankByCode()`, `BANKS_SOURCE` and `BANKS_RETRIEVED_AT`.
- `npm run update-banks` and a monthly workflow that regenerates the table and
  opens a pull request when the source changes.
- Consistency tests for the bank table.

## [0.1.0] - 2026-12-27

### Added

- `encode()` builds VietQR payloads (EMV QRCPS-MPM, NAPAS 247 account and card
  transfers) with amount, merchant fields and additional data, plus CRC.
- `decode()` and `validate()` parse payloads into a typed object and report
  validation issues with stable codes and severities, keeping proprietary
  fields in the parsed TLV tree.
- `crc16()` / `crc16Hex()` (CRC-16/CCITT-FALSE over UTF-8).
- `removeDiacritics()` and `sanitizeText()` for Vietnamese free text.
- Bank BIN table (`BANKS`, `findBank()`, `findBankByShortName()`) compiled
  from public sources.
- ESM, CommonJS and minified ESM/IIFE builds.

[0.1.1]: https://github.com/thanhan92f1/vietqr-ts/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/thanhan92f1/vietqr-ts/releases/tag/v0.1.0
