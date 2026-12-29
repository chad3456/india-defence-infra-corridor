/** The headline themes the state console follows, and the search each one makes beside the state's name. */
export const STATE_TOPICS: ReadonlyArray<readonly [string, string]> = [
  ["Government", "(government OR cabinet OR \"chief minister\" OR governor)"],
  ["Infrastructure", "(highway OR railway OR airport OR metro OR project)"],
  ["Economy", "(investment OR industry OR jobs OR budget)"],
  ["Public order", "(police OR protest OR court OR arrested)"],
];
