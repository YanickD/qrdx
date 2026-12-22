<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/** An age gate's question. */
final readonly class AgeGateAge
{
    /** Yes and No buttons */
    public const YES_NO = 'yes-no';

    /** A date of birth, worked out in the visitor's browser and never sent; browsers without JavaScript get the Yes and No buttons */
    public const BIRTH_DATE = 'birth-date';

    public function __construct(
        /** The youngest age that may continue, 13 to 99 */
        public int $minimum,
        /** How visitors answer: self::YES_NO or self::BIRTH_DATE */
        public string $answer = self::YES_NO,
        /** Where an under-age visitor goes (https); null shows a "This content isn't available" screen */
        public ?string $underAgeUrl = null,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self($f->int('minimum'), $f->string('answer'), $f->nullableString('underAgeUrl'));
    }

    /**
     * The JSON the API takes.
     *
     * @return array{minimum: int, answer: string, underAgeUrl: string|null}
     */
    public function toArray(): array
    {
        return ['minimum' => $this->minimum, 'answer' => $this->answer, 'underAgeUrl' => $this->underAgeUrl];
    }
}
