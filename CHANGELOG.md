# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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

[0.1.0]: https://github.com/thanhan92f1/vietqr-ts/releases/tag/v0.1.0
