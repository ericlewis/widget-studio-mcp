/** Hand-drawn 24x24 stroke paths (lucide-style) for the ChatKit icon set.
 * Shared by the DOM renderer and the satori PNG renderer. */
export const ICON_PATHS: Record<string, string> = {
  check: "M4 12.5l5 5L20 6.5",
  "check-circle": "M9 12l2.2 2.2L15.5 9.5 M12 21a9 9 0 100-18 9 9 0 000 18z",
  "chevron-left": "M14.5 5.5L8 12l6.5 6.5",
  "chevron-right": "M9.5 5.5L16 12l-6.5 6.5",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18z M12 7v5.2l3.4 2",
  calendar: "M5 6h14a1 1 0 011 1v12a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1z M8 3.5V8 M16 3.5V8 M4 11h16",
  sparkle: "M12 3l2.2 6.3L20 12l-5.8 2.7L12 21l-2.2-6.3L4 12l5.8-2.7L12 3z",
  "sparkle-double": "M10 4l1.8 5L17 11l-5.2 2L10 18l-1.8-5L3 11l5.2-2L10 4z M18 15l.9 2.4L21 18.5l-2.1 1.1L18 22l-.9-2.4L15 18.5l2.1-1.1L18 15z",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8L12 3.5z",
  "star-filled": "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8L12 3.5z",
  search: "M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13z M15.5 15.5L20.5 20.5",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18z M12 10.5V16 M12 7.6v.2",
  "circle-question": "M12 21a9 9 0 100-18 9 9 0 000 18z M9.6 9.2a2.5 2.5 0 114 2c-.9.7-1.6 1.2-1.6 2.3 M12 16.8v.2",
  bolt: "M13 2.5L5 13.5h5.5L11 21.5l8-11h-5.5L13 2.5z",
  globe: "M12 21a9 9 0 100-18 9 9 0 000 18z M3 12h18 M12 3c2.5 2.4 3.8 5.6 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.6-3.8-9S9.5 5.4 12 3z",
  "map-pin": "M12 21s-6.5-5.3-6.5-10a6.5 6.5 0 1113 0c0 4.7-6.5 10-6.5 10z M12 13.2a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  phone: "M5 4h4l1.5 4.5-2.2 1.6a12 12 0 005.6 5.6l1.6-2.2L20 15v4a1.5 1.5 0 01-1.7 1.5C10.4 19.6 4.4 13.6 3.5 5.7A1.5 1.5 0 015 4z",
  mail: "M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1z M3.5 7.5L12 13l8.5-5.5",
  user: "M12 11.5a4 4 0 100-8 4 4 0 000 8z M4.5 20.5a7.5 7.5 0 0115 0",
  profile: "M12 11.5a4 4 0 100-8 4 4 0 000 8z M4.5 20.5a7.5 7.5 0 0115 0",
  plus: "M12 4.5v15 M4.5 12h15",
  "external-link": "M10 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-4 M14 4h6v6 M20 4l-9 9",
  dot: "M12 13.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
  "dots-horizontal": "M6 12h.2 M12 12h.2 M18 12h.2",
  "dots-vertical": "M12 6h.2 M12 12h.2 M12 18h.2",
  play: "M8 5.5v13l11-6.5L8 5.5z",
  document: "M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z M13.5 3.5V8H18",
  "page-blank": "M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z",
  chart: "M4 20h16 M7 20v-6 M12 20V9 M17 20V4",
  analytics: "M4 20h16 M7 20v-6 M12 20V9 M17 20V4",
  lightbulb: "M9.5 18h5 M10.2 21h3.6 M12 3a6 6 0 013.5 10.9c-.8.6-1 1.3-1 2.1h-5c0-.8-.2-1.5-1-2.1A6 6 0 0112 3z",
  "settings-slider": "M4 7h10 M18 7h2 M14 4.8v4.4 M4 17h2 M10 17h10 M6 14.8v4.4",
  write: "M16.5 4.5l3 3L8 19l-4 1 1-4L16.5 4.5z",
  "write-alt": "M16.5 4.5l3 3L8 19l-4 1 1-4L16.5 4.5z",
  "book-open": "M12 6.5C10.5 5 8.5 4.5 3.5 4.5v14c5 0 7 .5 8.5 2 1.5-1.5 3.5-2 8.5-2v-14c-5 0-7 .5-8.5 2z M12 6.5v14",
  reload: "M20 12a8 8 0 11-2.3-5.6 M18 3v4h-4",
  bug: "M9 8a3 3 0 016 0v1H9V8z M6 12h12v3a6 6 0 01-12 0v-3z M6 12V9 M18 12V9 M3.5 10L6 11 M20.5 10L18 11 M3.5 18l3-1.5 M20.5 18l-3-1.5 M12 9v9.5",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z M4 7.5l8 4.5 8-4.5 M12 12v9",
  desktop: "M4 4h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1z M9 20h6 M12 16v4",
  mobile: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1z M11 17.5h2",
  images: "M6 6h13a1 1 0 011 1v11a1 1 0 01-1 1H6a1 1 0 01-1-1V7a1 1 0 011-1z M5 15l4-4 4 4 3-3 4 4 M9.5 10h.2",
  confetti: "M6 10L3 21l11-3 M6 10l8 8 M10 5.5v.2 M15 4l-1 2.5 M19.5 8.5L17 9.5 M20 14v.2 M14 11l6-6",
  compass: "M12 21a9 9 0 100-18 9 9 0 000 18z M15.5 8.5l-2 5-5 2 2-5 5-2z",
  suitcase: "M5 8h14a1 1 0 011 1v9a1 1 0 01-1 1H5a1 1 0 01-1-1V9a1 1 0 011-1z M9 8V6a2 2 0 012-2h2a2 2 0 012 2v2",
  keys: "M14 10a4 4 0 10-4 4l1-1v2h2v2h2v2h3v-3l-4.6-4.6c.4-.4.6-.9.6-1.4z",
  atom: "M12 12h.2 M12 21c2.5 0 4.5-4 4.5-9S14.5 3 12 3 7.5 7 7.5 12s2 9 4.5 9z M4.2 16.5c1.2 2.2 5.7 1.6 10-1 4.3-2.5 6.8-6.2 5.6-8.4-1.2-2.2-5.7-1.6-10 1-4.3 2.5-6.8 6.2-5.6 8.4z",
  agent: "M12 8a4.5 4.5 0 014.5 4.5V17h-9v-4.5A4.5 4.5 0 0112 8z M12 8V5 M12 5h.2 M7.5 14H5 M19 14h-2.5",
  wreath: "M12 16a5 5 0 100-10 5 5 0 000 10z M6 18c1.5 1.8 3.6 3 6 3s4.5-1.2 6-3",
  notebook: "M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1z M9 3v18 M12 8h4 M12 12h4",
  "notebook-pencil": "M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1z M9 3v18 M16.2 8.3l1.5 1.5-4.2 4.2-2 .5.5-2 4.2-4.2z",
  lab: "M9.5 3h5 M10.5 3v6L5 18.5A1.5 1.5 0 006.3 21h11.4a1.5 1.5 0 001.3-2.5L13.5 9V3",
  lifesaver: "M12 21a9 9 0 100-18 9 9 0 000 18z M12 16a4 4 0 100-8 4 4 0 000 8z M5.7 5.7l3.5 3.5 M18.3 5.7l-3.5 3.5 M18.3 18.3l-3.5-3.5 M5.7 18.3l3.5-3.5",
  "empty-circle": "M12 21a9 9 0 100-18 9 9 0 000 18z",
  "book-closed": "M6.5 3H19v18H6.5A2.5 2.5 0 014 18.5v-13A2.5 2.5 0 016.5 3z M4 18.5A2.5 2.5 0 016.5 16H19",
  "book-clock": "M6.5 3H19v18H6.5A2.5 2.5 0 014 18.5v-13A2.5 2.5 0 016.5 3z M4 18.5A2.5 2.5 0 016.5 16H19 M11.5 7v3l2 1.2",
  batch: "M4 8l8-4.5L20 8l-8 4.5L4 8z M4 12l8 4.5 8-4.5 M4 16l8 4.5 8-4.5",
  maps: "M9 4L4 6v14l5-2 6 2 5-2V4l-5 2-6-2z M9 4v14 M15 6v14",
  name: "M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1z M7 14c.4-1.2 1.5-2 2.7-2s2.3.8 2.7 2 M9.7 9.8a1.4 1.4 0 100-.1 M15.5 10h3 M15.5 13.5h3",
  "profile-card": "M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1z M7 14c.4-1.2 1.5-2 2.7-2s2.3.8 2.7 2 M9.7 9.8a1.4 1.4 0 100-.1 M15.5 10h3 M15.5 13.5h3",
  "square-code": "M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z M10 9.5L7.5 12l2.5 2.5 M14 9.5l2.5 2.5L14 14.5",
  "square-image": "M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z M4 16l4.5-4.5 4 4 2.5-2.5 5 5 M9.5 9h.2",
  "square-text": "M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z M8 9h8 M8 12.5h8 M8 16h5",
  "check-circle-filled": "M12 21a9 9 0 100-18 9 9 0 000 18z M9 12l2.2 2.2L15.5 9.5",
};

export const FILLED_ICONS = new Set(["star-filled", "dot"]);

/** Standalone SVG markup for an icon (data-URI friendly). */
export function iconSVG(name: string, color: string, surface = "#ffffff"): string {
  const cleaned = name.replace(/^(lucide|vendor):/, "");
  if (cleaned === "check-circle-filled") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
      `<circle cx="12" cy="12" r="9" fill="${color}"/>` +
      `<path d="M8.6 12.2l2.3 2.3 4.5-4.8" fill="none" stroke="${surface}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  const filled = FILLED_ICONS.has(cleaned);
  const path = ICON_PATHS[cleaned] ?? ICON_PATHS.dot;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${filled ? color : "none"}" ` +
    `stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
