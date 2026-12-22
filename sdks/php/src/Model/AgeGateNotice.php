<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/** A notice the visitor accepts before the code opens. */
final readonly class AgeGateNotice
{
    public function __construct(
        /** Plain text (line breaks kept), up to 600 characters */
        public string $message,
        /** Up to 80 characters; null for "Before you continue" in the visitor's language */
        public ?string $title = null,
        /** A box the visitor must tick; null for none */
        public ?AgeGateCheckbox $checkbox = null,
        /** Up to 30 characters; null for "Continue" */
        public ?string $continueLabel = null,
        /** A second button that sends the visitor elsewhere; null for none */
        public ?AgeGateLeave $leave = null,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $checkbox = $f->nullableFields('checkbox');
        $leave = $f->nullableFields('leave');

        return new self(
            $f->string('message'),
            $f->nullableString('title'),
            $checkbox === null ? null : AgeGateCheckbox::from($checkbox),
            $f->nullableString('continueLabel'),
            $leave === null ? null : AgeGateLeave::from($leave),
        );
    }

    /**
     * The JSON the API takes.
     *
     * @return array{title: string|null, message: string, checkbox: array{label: string|null}|null, continueLabel: string|null, leave: array{label: string|null, url: string}|null}
     */
    public function toArray(): array
    {
        return [
            'title' => $this->title,
            'message' => $this->message,
            'checkbox' => $this->checkbox?->toArray(),
            'continueLabel' => $this->continueLabel,
            'leave' => $this->leave?->toArray(),
        ];
    }
}
