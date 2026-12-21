<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The workspace's live codes that won't work for someone scanning them
 * (GET /health): what the dashboard's Health page shows.
 */
final readonly class HealthReport
{
    /**
     * @param list<HealthIssue> $issues the worst first, then the most scanned in 30 days
     * @param list<PausedCode> $paused codes paused by their owner: listed, never counted as issues
     */
    public function __construct(
        public \DateTimeImmutable $generatedAt,
        public HealthSummary $summary,
        /** Issues matching `type` and `severity`, before `limit` */
        public int $total,
        public array $issues,
        public array $paused,
        /** The workspace's Health page */
        public string $url,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            generatedAt: $f->dateTime('generatedAt'),
            summary: HealthSummary::from($f->fields('summary')),
            total: $f->int('total'),
            issues: array_map(HealthIssue::from(...), $f->list('issues')),
            paused: array_map(PausedCode::from(...), $f->list('paused')),
            url: $f->string('url'),
        );
    }
}
