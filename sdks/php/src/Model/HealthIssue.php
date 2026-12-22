<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * One reason a code won't work for someone scanning it.
 */
final readonly class HealthIssue
{
    /**
     * @param array{action: string, label: string, url: string} $fix where it's fixed in the QRdx dashboard: `label` is what the button says
     */
    public function __construct(
        /** The code's id */
        public string $codeId,
        public ?string $title,
        /** The link the printed code holds */
        public string $shortLink,
        /** "destination", "domain", "page", "schedule", "scan-limit" or "traffic" (scans that suddenly stopped) */
        public string $type,
        /** The exact reason, such as "not-found", "dns", "expired" or "scans-stopped"; `message` says it in a sentence */
        public string $reason,
        /** "critical" (scanners get an error or the fallback now), "warning" (will break soon, or may be broken) or "review" (worth a look) */
        public string $severity,
        /** The reason in one English sentence */
        public string $message,
        public HealthIssueDetail $detail,
        /** Scans in the last 30 days; null while the code is frozen over Free's limit (seeing them needs an upgrade) */
        public ?int $scans30d,
        public array $fix,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $fix = $f->fields('fix');

        return new self(
            codeId: $f->string('codeId'),
            title: $f->nullableString('title'),
            shortLink: $f->string('shortLink'),
            type: $f->string('type'),
            reason: $f->string('reason'),
            severity: $f->string('severity'),
            message: $f->string('message'),
            detail: HealthIssueDetail::from($f->fields('detail')),
            scans30d: $f->nullableInt('scans30d'),
            fix: ['action' => $fix->string('action'), 'label' => $fix->string('label'), 'url' => $fix->string('url')],
        );
    }
}
