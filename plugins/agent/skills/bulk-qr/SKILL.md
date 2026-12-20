---
name: bulk-qr
description: Make hundreds or thousands of QR codes from a CSV or spreadsheet with QRdx, one file per row, named from a column, in one style, with failed rows reported and the folder zipped for handover. Runs on this machine with the QRdx CLI batch command, so nothing is uploaded. Also covers creating many dynamic codes in one REST API request. Use when the user says "QR codes for every row of this CSV", "bulk QR codes", "batch generate QR codes", "a QR code for each product, table, seat, employee or asset", "QR codes from a spreadsheet", "mail merge QR codes", "hundreds of QR codes", or needs a zip of codes for a printer.
license: MIT
compatibility: Requires Node.js 22 or later and network access to the npm registry. Zipping uses the system zip command.
metadata:
  version: "1.1.0"
---

# Bulk QR codes

Turn a CSV into one QR code per row with the QRdx CLI's `batch` command. The codes are drawn on this machine; nothing is uploaded and there is no row limit.

Every command runs `npx @qrdx/cli@0.0.23`. The version is pinned on purpose: don't drop it or use `@latest`. The generate-qr skill lists every style flag; this skill is about getting a clean batch out of real data.

## Workflow

1. **Look at the data first.** Read the header and a few rows. Find the column that holds what each code encodes, and the column to name files by. If the file is an `.xlsx`, ask the user to export it as CSV, or convert it if a tool for that is at hand; the CLI reads CSV only.
2. **Check the rows before drawing:**
   - Count the rows, so you can compare with the result.
   - Look for empty values, leading or trailing spaces, and links without `https://` (a bare `example.com/a` is encoded as plain text, which not every phone offers to open).
   - Look at the name column for repeats. The CLI makes names safe for files itself (`A/B` is saved as `A-B`), so a name on disk can differ from the cell.
   Tell the user what you found and fix only what they agree to. Don't silently edit their data.
3. **Agree on one style and one format** for the whole batch: SVG for a designer or printer, PNG at a set size for labels and documents.
4. **Run a small test first** when the batch is large: the first 3 rows, into a scratch folder. Show one code and get a yes.
5. **Run the batch** (command below), then **verify** (next section).
6. **Zip the folder** if the user wants one file to send, and report the counts.

## The command

```bash
npx @qrdx/cli@0.0.23 batch tables.csv -o codes --format png --size 1024 --margin 4 \
  --value-column url --name-column table
```

- `-o, --out <folder>`: where the codes go (default `qr-codes`). The CLI creates it.
- `--format`: `svg` (default), `png`, `webp`, `gif`, `bmp`, `ico`, `tiff`, `tiff-cmyk` or `eps`.
- `--value-column <name or number>`: the column to encode. Without it the CLI takes the first column named value, url, link, data, content, text, qr or qr code; otherwise the first column. **Name it yourself** whenever the CSV has more than one column, so the wrong one is never encoded.
- `--name-column <name or number>`: the column for file names. Without it the CLI takes a column named file name, name, label, id, title or sku; otherwise the files are `qr-00001`, `qr-00002` and so on.
- `--no-header`: the first row is data, not column names.
- `--jobs <1-64>`: codes drawn at a time (default 4 for SVG, 8 otherwise).
- Every style flag of `generate` (`--fg`, `--body`, `--eye`, `--frame`, `--logo`, `--level` and the rest) applies to all the codes.

With this `tables.csv`:

```csv
table,url
Table 1,https://example.com/t/1
Table 2,https://example.com/t/2
Table 3,
Table 2,https://example.com/t/2b
```

the command prints `4 rows · 3 saved · 1 skipped` and writes `codes/Table 1.png`, `codes/Table 2.png`, `codes/Table 2-2.png` and `codes/errors.csv`.

## What to check afterwards

- **The counts.** Saved plus skipped must equal the rows you counted in step 2.
- **`errors.csv`** in the output folder lists each skipped row: `row,value,error`. `row` is the line number in the CSV file, with the header as line 1. The reasons are an empty value or too much data for one code. The command fails only when no code at all could be made, so **a successful run can still have skipped rows**: always look for this file.
- **Repeated names.** A second row with the same name is saved with `-2`, a third with `-3`. Tell the user which names repeated: two codes named for the same table usually means a mistake in the sheet.
- **A sample.** Read two or three files back, including the last one, as the qr-scan-check skill describes, and compare with their rows.

## Zip it

```bash
zip -r -X codes.zip codes -x '*.DS_Store'
```

The CLI doesn't make zips; this is the system `zip`. Decide with the user whether `errors.csv` goes along (leave it out with `-x 'codes/errors.csv'` when the zip is for a printer).

## Many dynamic codes

`batch` makes static codes: each holds its row's value for good. When the links must stay changeable after printing, or scans should be counted per code, create dynamic codes first and then draw their short links:

1. Create them with the QRdx REST API, which takes an array of up to 1,000 codes in one request. It needs a QRdx API key, read from `$QRDX_API_KEY` (never paste it into the chat or a file), and a plan that includes creating codes in bulk; without that the API answers `402 PLAN_REQUIRED`.

   ```bash
   curl -fsS https://api.qrdx.dev/v1/codes \
     -H "Authorization: Bearer $QRDX_API_KEY" -H "Content-Type: application/json" \
     -H "Idempotency-Key: <a fresh UUID for this batch>" -H "Prefer: return=minimal" \
     -d '[{"destinationUrl":"https://example.com/t/1","title":"Table 1"},
          {"destinationUrl":"https://example.com/t/2","title":"Table 2"}]' > created.json
   ```

   An array is all or nothing: if any row has a problem, nothing is created and the answer lists every problem by `index`. The `Idempotency-Key` makes a retry after a timeout return the same codes instead of creating them twice, so reuse the same key when you retry the same batch.
2. Write a CSV from the response with each code's `title` and `shortLink`.
3. Run `batch` on that CSV with `--value-column shortLink --name-column title`.

Each workspace's plan includes a number of active dynamic codes (https://qrdx.dev/docs/plans-and-limits). Say how many the batch will add before you create them. The dynamic-qr skill covers single codes and changing destinations.

## Pitfalls

- **Quote values with commas.** A URL with a comma in its query must sit in double quotes in the CSV, or it is split into two columns.
- **PNG, WebP, GIF, BMP, ICO and TIFF need `sharp`**, which npm installs with the CLI as an optional dependency. If it is missing the CLI says so; SVG and EPS need nothing extra.
- **Secrets in rows** (Wi-Fi passwords, tokens): they end up inside the codes and in `errors.csv` when a row fails. Don't ask for them, write them into a CSV or a command, or open a CSV the person says holds them, or its `errors.csv`. For one Wi-Fi network, the generate-qr skill's `wifi` command asks the person for the password in their own terminal. For a file of them, give the person the `batch` command to run on their own computer.
- **Don't run the batch into the user's source folder.** Use a new output folder each time, so an old run's files are never mixed in.
- **One code per row, not per cell.** Several links per row need several runs with a different `--value-column` and output folder.
