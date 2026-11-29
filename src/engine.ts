// Hawa Sahi engine: reads a family's day, then rebuilds it under the official advisory for the day's AQI band.
// The implementation lives in ./planner; this file is the single public entry point.
export type { Activity, Band, Cat, Hack, Household, Mode, PlanItem, Status } from './planner/types';
export { BANDS, SOURCES, bandFromReading, fmt } from './planner/bands';
export { classify } from './planner/classify';
export { parseRoutine } from './planner/parse';
export { replan } from './planner/replan';
export { SAMPLE, homeHacks, summarize } from './planner/advice';
