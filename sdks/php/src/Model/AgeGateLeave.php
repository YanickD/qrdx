<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/** A notice's second button, which sends the visitor elsewhere. */
final readonly class AgeGateLeave
{
    public function __construct(
        /** Where the button goes (https) */
        public string $url,
        /** Up to 30 characters; null for "Leave" in the visitor's language */
        public ?string $label = null,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->string('url'), $f->nullableString('label'));
    }

    /**
     * The JSON the API takes.
     *
     * @return array{label: string|null, url: string}
     */
    public function toArray(): array
    {
        return ['label' => $this->label, 'url' => $this->url];
    }
}
