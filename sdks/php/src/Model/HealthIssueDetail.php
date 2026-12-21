<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The facts behind a health issue's reason; which ones are set depends on it.
 */
final readonly class HealthIssueDetail
{
    public function __construct(
        /** HTTP status the destination answered */
        public ?int $status,
        /** Host the destination's redirects ended on */
        public ?string $host,
        /** The custom domain the code's link uses */
        public ?string $domain,
        /** When the destination or domain was last checked */
        public ?\DateTimeImmutable $checkedAt,
        /** Failed checks in a row */
        public ?int $failures,
        /** The schedule's start or end */
        public ?\DateTimeImmutable $at,
        /** Scans so far */
        public ?int $used,
        /** The code's scan limit */
        public ?int $limit,
        /** Scans in the 4 weeks before the last 7 days */
        public ?int $before,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            status: $f->nullableInt('status'),
            host: $f->nullableString('host'),
            domain: $f->nullableString('domain'),
            checkedAt: $f->nullableDateTime('checkedAt'),
            failures: $f->nullableInt('failures'),
            at: $f->nullableDateTime('at'),
            used: $f->nullableInt('used'),
            limit: $f->nullableInt('limit'),
            before: $f->nullableInt('before'),
        );
    }
}
