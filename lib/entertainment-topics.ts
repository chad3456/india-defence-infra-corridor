/** Searches for the /entertainment live panel. No node imports, so the API route and the page can share them. */

/**
 * The live panel's searches: neutral, so a slump is reported as readily as a
 * record. Headlines are pointers to reports, never figures for the charts.
 */
export const ENT_LIVE_TOPICS: Array<[string, string]> = [
  ["Box office", '("Avengers Doomsday" OR Marvel OR "Spider-Man") India "box office" when:3d'],
  ["Merchandise", '(Marvel OR Avengers OR "Doomsday") India (merchandise OR collaboration OR "limited edition" OR licensed OR collectibles) when:3d'],
  ["Brand tie-ins", '("Burger King" OR TVS OR MINISO OR Hamleys OR Blinkit) (Marvel OR Avengers) when:7d'],
  ["Comics", 'India (comics OR manga OR "graphic novel" OR "Comic Con India" OR "Amar Chitra Katha" OR "Raj Comics") when:7d'],
  ["Board games", 'India ("board game" OR "board games" OR "tabletop") when:7d'],
  ["Streaming", '(JioHotstar OR "Disney+ Hotstar") (Marvel OR Disney OR subscribers) when:7d'],
];
