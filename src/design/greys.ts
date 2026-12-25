/**
 * The greys. Every colour in KI is one of these.
 *
 * Three families of twelve steps, from Radix Colors 3.0.0 (MIT): `gray` for the
 * light room, `slateDark` for the dark one, `grayDark` for matter on the black
 * field of the black one. Copied rather than depended on: KI uses the values and
 * nothing else of the package.
 */
export const GREYS = {
  gray: {
    1: "#fcfcfc", 2: "#f9f9f9", 3: "#f0f0f0", 4: "#e8e8e8", 5: "#e0e0e0", 6: "#d9d9d9",
    7: "#cecece", 8: "#bbbbbb", 9: "#8d8d8d", 10: "#838383", 11: "#646464", 12: "#202020",
  },
  slateDark: {
    1: "#111113", 2: "#18191b", 3: "#212225", 4: "#272a2d", 5: "#2e3135", 6: "#363a3f",
    7: "#43484e", 8: "#5a6169", 9: "#696e77", 10: "#777b84", 11: "#b0b4ba", 12: "#edeef0",
  },
  grayDark: {
    1: "#111111", 2: "#191919", 3: "#222222", 4: "#2a2a2a", 5: "#313131", 6: "#3a3a3a",
    7: "#484848", 8: "#606060", 9: "#6e6e6e", 10: "#7b7b7b", 11: "#b4b4b4", 12: "#eeeeee",
  },
} as const;

export const BLACK = "#000000";
