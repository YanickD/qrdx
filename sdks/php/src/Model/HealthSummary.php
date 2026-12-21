<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The counts at the top of a HealthReport.
 */
final readonly class HealthSummary
{
    /**
     * @param array{critical: int, warning: int, review: int} $issues issues by severity, before any filter
     * @param array{available: bool, checked: int, unchecked: int, lastCheckedAt: \DateTimeImmutable|null} $destinations how far QRdx's destination checks have got; `available` is false on a server whose database doesn't have them yet
     */
    public function __construct(
        /** Live codes, paused ones left out */
        public int $codes,
        /** Of those, codes without any issue */
        public int $healthy,
        /** `healthy` / `codes`, 1 when there are none */
        public float $healthyShare,
        public array $issues,
        public int $paused,
        public array $destinations,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $issues = $f->fields('issues');
        $destinations = $f->fields('destinations');

        return new self(
            codes: $f->int('codes'),
            healthy: $f->int('healthy'),
            healthyShare: $f->float('healthyShare'),
            issues: [
                'critical' => $issues->int('critical'),
                'warning' => $issues->int('warning'),
                'review' => $issues->int('review'),
            ],
            paused: $f->int('paused'),
            destinations: [
                'available' => $destinations->bool('available'),
                'checked' => $destinations->int('checked'),
                'unchecked' => $destinations->int('unchecked'),
                'lastCheckedAt' => $destinations->nullableDateTime('lastCheckedAt'),
            ],
        );
    }
}
