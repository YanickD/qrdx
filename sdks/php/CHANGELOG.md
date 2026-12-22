# Changelog

## Unreleased

- `Model\LinkPreview` and `Code::$linkPreview`: the card chat and social apps show when a code's short link is shared (`title`, `description`, `image`). `codes->create(linkPreview: …)`, `createMany()` rows and `codes->update(linkPreview: …)` send it; `null` in an update removes it.
- `Model\AgeGate` and `Code::$ageGate` (Pro and Business): a screen before a code opens that asks the visitor's age (`Model\AgeGateAge`, answered `AgeGateAge::YES_NO` or `AgeGateAge::BIRTH_DATE`), shows a notice they accept (`Model\AgeGateNotice`, with `Model\AgeGateCheckbox` and `Model\AgeGateLeave`), or both. `codes->create(ageGate: …)`, `createMany()` rows and `codes->update(ageGate: …)` send it; `null` in an update removes it.
- `codes->health(type:, severity:, limit:)` (`GET /health`, `getCodeHealth`) returns a `Model\HealthReport`: the workspace's live codes that won't work for someone scanning them, each `Model\HealthIssue` with its `severity`, `message`, `scans30d`, `detail` (`Model\HealthIssueDetail`) and `fix`, the dashboard link that fixes it; paused codes are `Model\PausedCode`. The client now covers 31 operations.

## 0.0.1

The first version, not yet on Packagist.

- `Qrdx\Client` covers the 30 operations of the QRdx REST API, with named arguments, readonly response objects, generators over lists, one exception class per status, and retries.
- `render()`, `barcodes->render()`, `barcodes->image()` and `art->createPng()` return images as bytes with their content type.
- `codes->createManyMinimal()` sends `Prefer: return=minimal` and returns a `CodeSummary` per code, the 9 fields the API sends then. `codes->create()` and `codes->createMany()` have no `minimal` argument: they always return full codes.
- `Qrdx\Webhook` checks `X-QRdx-Signature`.
- Any PSR-18 client, found by php-http/discovery when none is given; PHP 8.3 or later.
