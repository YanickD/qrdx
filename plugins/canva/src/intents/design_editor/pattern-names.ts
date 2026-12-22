import type {
  BODY_PATTERN,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
} from "qrdx";
import { defineMessages, type MessageDescriptor } from "react-intl";

// The patterns each picker offers (the engine's types also name retired
// ones, which it still draws for old designs but doesn't offer).
export type OfferedBodyPattern = (typeof BODY_PATTERN)[number];
export type OfferedEyePattern = (typeof CORNER_EYE_PATTERNS)[number];
export type OfferedEyeDotPattern = (typeof CORNER_EYE_DOT_PATTERNS)[number];

/** Every pattern the app offers, in any of its three pickers. */
export type PatternId =
  | OfferedBodyPattern
  | OfferedEyePattern
  | OfferedEyeDotPattern;

// Each pattern's name, read by screen readers on its choice in a picker (the
// picker's own label says which part of the code it shapes). The words
// follow the names in the qrdx.dev editor, in sentence case, except
// "pacman", which is a game's trademark: here it's "Bite". A pattern that
// several pickers offer has one name. The engine adds patterns over time:
// the Record makes TypeScript ask for a name for each new one.
export const PATTERN_NAMES: Record<PatternId, MessageDescriptor> =
  defineMessages({
    square: {
      defaultMessage: "Square",
      description:
        "Name of a QR code pattern (a square shape), read by screen readers on its choice in a pattern picker.",
    },
    rounded: {
      defaultMessage: "Rounded",
      description:
        "Name of a QR code pattern (a square with rounded corners), read by screen readers on its choice in a pattern picker.",
    },
    "extra-rounded": {
      defaultMessage: "Extra rounded",
      description:
        "Name of a QR code pattern (a square with very rounded corners), read by screen readers on its choice in a pattern picker.",
    },
    circle: {
      defaultMessage: "Circle",
      description:
        "Name of a QR code pattern (a circle shape), read by screen readers on its choice in a pattern picker.",
    },
    "circle-large": {
      defaultMessage: "Large circle",
      description:
        "Name of a QR code pattern (large round dots), read by screen readers on its choice in a pattern picker.",
    },
    "circle-mixed": {
      defaultMessage: "Mixed",
      description:
        "Name of a QR code pattern (round dots of mixed sizes), read by screen readers on its choice in a pattern picker.",
    },
    "small-square": {
      defaultMessage: "Small square",
      description:
        "Name of a QR code pattern (small square dots), read by screen readers on its choice in a pattern picker.",
    },
    "random-dots": {
      defaultMessage: "Random dots",
      description:
        "Name of a QR code pattern (dots of random sizes), read by screen readers on its choice in a pattern picker.",
    },
    "vertical-line": {
      defaultMessage: "Vertical line",
      description:
        "Name of a QR code pattern (dots joined into vertical lines), read by screen readers on its choice in a pattern picker.",
    },
    "horizontal-line": {
      defaultMessage: "Horizontal line",
      description:
        "Name of a QR code pattern (dots joined into horizontal lines), read by screen readers on its choice in a pattern picker.",
    },
    liquid: {
      defaultMessage: "Liquid",
      description:
        "Name of a QR code pattern (dots that flow into each other like liquid), read by screen readers on its choice in a pattern picker.",
    },
    "liquid-horizontal": {
      defaultMessage: "Liquid rows",
      description:
        "Name of a QR code pattern (dots that flow into each other along rows), read by screen readers on its choice in a pattern picker.",
    },
    "liquid-vertical": {
      defaultMessage: "Liquid columns",
      description:
        "Name of a QR code pattern (dots that flow into each other along columns), read by screen readers on its choice in a pattern picker.",
    },
    classy: {
      defaultMessage: "Classy",
      description:
        "Name of a QR code pattern (squares with two opposite corners rounded), read by screen readers on its choice in a pattern picker.",
    },
    "classy-rounded": {
      defaultMessage: "Classy rounded",
      description:
        "Name of a QR code pattern (a softer version of the Classy pattern), read by screen readers on its choice in a pattern picker.",
    },
    diamond: {
      defaultMessage: "Diamond",
      description:
        "Name of a QR code pattern (a diamond shape), read by screen readers on its choice in a pattern picker.",
    },
    pacman: {
      defaultMessage: "Bite",
      description:
        "Name of a QR code pattern (a circle with a wedge-shaped bite cut out of it), read by screen readers on its choice in a pattern picker.",
    },
    leaf: {
      defaultMessage: "Leaf",
      description:
        "Name of a QR code pattern (a leaf shape), read by screen readers on its choice in a pattern picker.",
    },
    "leaf-reverse": {
      defaultMessage: "Reversed leaf",
      description:
        "Name of a QR code pattern (a leaf shape pointing the other way), read by screen readers on its choice in a pattern picker.",
    },
    plus: {
      defaultMessage: "Plus",
      description:
        "Name of a QR code pattern (a plus sign shape), read by screen readers on its choice in a pattern picker.",
    },
    hexagon: {
      defaultMessage: "Hexagon",
      description:
        "Name of a QR code pattern (a hexagon shape), read by screen readers on its choice in a pattern picker.",
    },
    octagon: {
      defaultMessage: "Octagon",
      description:
        "Name of a QR code pattern (an octagon shape), read by screen readers on its choice in a pattern picker.",
    },
    star: {
      defaultMessage: "Star",
      description:
        "Name of a QR code pattern (a star shape), read by screen readers on its choice in a pattern picker.",
    },
    heart: {
      defaultMessage: "Heart",
      description:
        "Name of a QR code pattern (a heart shape), read by screen readers on its choice in a pattern picker.",
    },
    mosaic: {
      defaultMessage: "Mosaic",
      description:
        "Name of a QR code pattern (tiles like a mosaic), read by screen readers on its choice in a pattern picker.",
    },
    stitch: {
      defaultMessage: "Stitch",
      description:
        "Name of a QR code pattern (short lines like sewing stitches), read by screen readers on its choice in a pattern picker.",
    },
    pixel: {
      defaultMessage: "Pixel",
      description:
        "Name of a QR code pattern (small square pixels), read by screen readers on its choice in a pattern picker.",
    },
    gear: {
      defaultMessage: "Gear",
      description:
        "Name of a QR code pattern (a gear wheel shape), read by screen readers on its choice in a pattern picker.",
    },
    diya: {
      defaultMessage: "Diya",
      description:
        "Name of a QR code pattern shaped like a diya, a small Indian oil lamp, read by screen readers on its choice in a pattern picker.",
    },
    "diya-reverse": {
      defaultMessage: "Reversed diya",
      description:
        "Name of a QR code pattern shaped like a diya (a small Indian oil lamp) pointing the other way, read by screen readers on its choice in a pattern picker.",
    },
    message: {
      defaultMessage: "Message",
      description:
        "Name of a QR code pattern (a speech bubble shape), read by screen readers on its choice in a pattern picker.",
    },
    "message-reverse": {
      defaultMessage: "Reversed message",
      description:
        "Name of a QR code pattern (a speech bubble shape pointing the other way), read by screen readers on its choice in a pattern picker.",
    },
    pointy: {
      defaultMessage: "Pointy",
      description:
        "Name of a QR code pattern (a shape with a pointed corner), read by screen readers on its choice in a pattern picker.",
    },
    drop: {
      defaultMessage: "Drop",
      description:
        "Name of a QR code pattern (a water drop shape), read by screen readers on its choice in a pattern picker.",
    },
    "drop-reverse": {
      defaultMessage: "Reversed drop",
      description:
        "Name of a QR code pattern (a water drop shape pointing the other way), read by screen readers on its choice in a pattern picker.",
    },
    bevel: {
      defaultMessage: "Bevel",
      description:
        "Name of a QR code pattern (a square with cut-off corners), read by screen readers on its choice in a pattern picker.",
    },
    squircle: {
      defaultMessage: "Squircle",
      description:
        "Name of a QR code pattern (a shape between a square and a circle), read by screen readers on its choice in a pattern picker.",
    },
    cushion: {
      defaultMessage: "Cushion",
      description:
        "Name of a QR code pattern (a puffy square like a cushion), read by screen readers on its choice in a pattern picker.",
    },
    shield: {
      defaultMessage: "Shield",
      description:
        "Name of a QR code pattern (a shield shape), read by screen readers on its choice in a pattern picker.",
    },
    petal: {
      defaultMessage: "Petal",
      description:
        "Name of a QR code pattern (a flower petal shape), read by screen readers on its choice in a pattern picker.",
    },
    porthole: {
      defaultMessage: "Porthole",
      description:
        "Name of a QR code pattern (a round ship's window shape), read by screen readers on its choice in a pattern picker.",
    },
    notch: {
      defaultMessage: "Notch",
      description:
        "Name of a QR code pattern (a square with a notch cut out), read by screen readers on its choice in a pattern picker.",
    },
    bud: {
      defaultMessage: "Bud",
      description:
        "Name of a QR code pattern (a flower bud shape), read by screen readers on its choice in a pattern picker.",
    },
    bowl: {
      defaultMessage: "Bowl",
      description:
        "Name of a QR code pattern (a bowl shape), read by screen readers on its choice in a pattern picker.",
    },
    "rounded-triangle": {
      defaultMessage: "Rounded triangle",
      description:
        "Name of a QR code pattern (a triangle with rounded corners), read by screen readers on its choice in a pattern picker.",
    },
    "cross-rounded": {
      defaultMessage: "Rounded cross",
      description:
        "Name of a QR code pattern (a cross with rounded ends), read by screen readers on its choice in a pattern picker.",
    },
    flower: {
      defaultMessage: "Flower",
      description:
        "Name of a QR code pattern (a flower shape), read by screen readers on its choice in a pattern picker.",
    },
    dots: {
      defaultMessage: "Dots",
      description:
        "Name of a QR code pattern (a group of small dots), read by screen readers on its choice in a pattern picker.",
    },
  });
