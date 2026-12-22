<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A screen shown before a code opens (Pro and Business): a question about
 * the visitor's age, a notice they accept, or both. Visitors answer for
 * themselves: it isn't an ID check. A gate with neither part is stored as
 * none. Pass one to `$client->codes->create(ageGate: …)` or
 * `update(ageGate: …)`.
 */
final readonly class AgeGate
{
    public function __construct(
        /** The age question; null for none */
        public ?AgeGateAge $age = null,
        /** A notice the visitor accepts; null for none */
        public ?AgeGateNotice $notice = null,
        /** A full https:// link to an image shown at the top; null for none */
        public ?string $logo = null,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $age = $f->nullableFields('age');
        $notice = $f->nullableFields('notice');

        return new self(
            $age === null ? null : AgeGateAge::from($age),
            $notice === null ? null : AgeGateNotice::from($notice),
            $f->nullableString('logo'),
        );
    }

    /**
     * The JSON the API takes.
     *
     * @return array{age: array<string, mixed>|null, notice: array<string, mixed>|null, logo: string|null}
     */
    public function toArray(): array
    {
        return ['age' => $this->age?->toArray(), 'notice' => $this->notice?->toArray(), 'logo' => $this->logo];
    }
}
