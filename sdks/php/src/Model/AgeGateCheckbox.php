<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/** A box the visitor must tick before continuing. */
final readonly class AgeGateCheckbox
{
    public function __construct(
        /** Up to 120 characters; null for "I agree" in the visitor's language */
        public ?string $label = null,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->nullableString('label'));
    }

    /**
     * The JSON the API takes.
     *
     * @return array{label: string|null}
     */
    public function toArray(): array
    {
        return ['label' => $this->label];
    }
}
