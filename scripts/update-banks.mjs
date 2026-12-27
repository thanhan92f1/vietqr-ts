// Regenerates src/banks-data.json from the public VietQR bank list.
//
//   npm run update-banks
//
// The file is only rewritten when the bank data changes, so the retrieval
// date in it (and in README.md) always marks the last real change. A summary
// of added, removed and changed entries is printed to stdout.
import { readFile, writeFile } from 'node:fs/promises';

const SOURCE = 'https://api.vietqr.io/v2/banks';
const DATA_FILE = new URL('../src/banks-data.json', import.meta.url);
const README = new URL('../README.md', import.meta.url);
const MIN_ENTRIES = 30;

const clean = (value) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : String(value ?? '').trim();

async function fetchSource() {
  const response = await fetch(SOURCE, {
    headers: { accept: 'application/json', 'user-agent': 'vietqr-ts-bank-table-updater' },
  });
  if (!response.ok) {
    throw new Error(`${SOURCE}: HTTP ${response.status}`);
  }
  const body = await response.json();
  if (!body || !Array.isArray(body.data)) {
    throw new Error(`${SOURCE}: unexpected response shape`);
  }
  return body.data;
}

function normalise(rows) {
  const notes = [];
  const byBin = new Map();
  // Lowest source id wins when two entries share a BIN, so the choice is stable.
  const ordered = [...rows].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
  for (const row of ordered) {
    const bin = clean(row.bin);
    const shortName = clean(row.shortName ?? row.short_name);
    const name = clean(row.name);
    const code = clean(row.code);
    const swift = clean(row.swift_code ?? row.swiftCode);
    if (!/^\d{6}$/.test(bin) || shortName === '' || name === '') {
      notes.push(`skipped invalid entry: ${JSON.stringify({ bin, shortName, name })}`);
      continue;
    }
    const existing = byBin.get(bin);
    if (existing) {
      notes.push(`skipped duplicate BIN ${bin} "${shortName}" (kept "${existing.shortName}")`);
      continue;
    }
    byBin.set(bin, { bin, shortName, name, code, swiftCode: swift === '' ? null : swift });
  }
  const banks = [...byBin.values()].sort((a, b) => (a.bin < b.bin ? -1 : a.bin > b.bin ? 1 : 0));
  const seen = new Map();
  for (const bank of banks) {
    const key = bank.shortName.toLowerCase();
    if (seen.has(key)) {
      notes.push(
        `warning: short name "${bank.shortName}" used by ${seen.get(key)} and ${bank.bin}`,
      );
    }
    seen.set(key, bank.bin);
  }
  return { banks, notes };
}

function summarise(previous, banks) {
  const before = new Map((previous ?? []).map((b) => [b.bin, b]));
  const after = new Map(banks.map((b) => [b.bin, b]));
  const lines = [];
  for (const [bin, bank] of after) {
    const old = before.get(bin);
    if (!old) {
      lines.push(`added   ${bin} ${bank.shortName}`);
    } else {
      for (const key of Object.keys(bank)) {
        if (old[key] !== bank[key]) {
          lines.push(
            `changed ${bin} ${key}: ${JSON.stringify(old[key])} -> ${JSON.stringify(bank[key])}`,
          );
        }
      }
    }
  }
  for (const [bin, bank] of before) {
    if (!after.has(bin)) {
      lines.push(`removed ${bin} ${bank.shortName}`);
    }
  }
  return lines;
}

const { banks, notes } = normalise(await fetchSource());
for (const note of notes) {
  console.log(note);
}
if (banks.length < MIN_ENTRIES) {
  throw new Error(`only ${banks.length} usable entries; refusing to overwrite the table`);
}

let previous;
try {
  previous = JSON.parse(await readFile(DATA_FILE, 'utf8'));
} catch {
  previous = undefined;
}

if (previous && JSON.stringify(previous.banks) === JSON.stringify(banks)) {
  console.log(`bank table unchanged (${banks.length} entries)`);
} else {
  const retrievedAt = process.env.BANKS_RETRIEVED_AT || new Date().toISOString().slice(0, 10);
  const changes = summarise(previous?.banks, banks);
  await writeFile(
    DATA_FILE,
    `${JSON.stringify({ source: SOURCE, retrievedAt, banks }, null, 2)}\n`,
  );
  const readme = await readFile(README, 'utf8');
  await writeFile(
    README,
    readme.replace(
      /(<!-- banks-retrieved -->)[^<]*(<!-- \/banks-retrieved -->)/,
      `$1${retrievedAt}$2`,
    ),
  );
  console.log(`bank table updated: ${banks.length} entries, retrieved ${retrievedAt}`);
  for (const line of changes) {
    console.log(line);
  }
}
