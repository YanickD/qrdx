<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A code its owner paused, in HealthReport::$paused.
 */
final readonly class PausedCode
{
    public function __construct(
        public string $codeId,
        public ?string $title,
        public string $shortLink,
        /** Scans in the last 30 days; null while the code is frozen over Free's limit */
        public ?int $scans30d,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            codeId: $f->string('codeId'),
            title: $f->nullableString('title'),
            shortLink: $f->string('shortLink'),
            scans30d: $f->nullableInt('scans30d'),
        );
    }
}
