# Security policy

## Supported versions

Only the latest released version receives fixes.

## Reporting a vulnerability

Please report security problems privately through GitHub's
[private vulnerability reporting](https://github.com/thanhan92f1/vietqr-ts/security/advisories/new)
rather than in a public issue. Include a minimal payload that reproduces the
problem. You should get a reply within a week.

## Scope

vietqr-ts only builds and parses text. Relevant issues include crashes or
excessive CPU use on crafted input, and payloads that `validate()` accepts even
though their CRC or structure is wrong. Remember that a QR code can be replaced
by an attacker: always show the decoded beneficiary and amount to the payer
before they confirm a transfer.
