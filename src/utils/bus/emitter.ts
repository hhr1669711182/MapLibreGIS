import mitt from "mitt";
import type { Emitter } from "mitt";
export type AppEvents = {
  "map:ready": unknown;
  "layer:switched": { key: string };
  "realtime:point": unknown;
  [key: string]: unknown;
};
export const emitter: Emitter<AppEvents> = mitt<AppEvents>();
export default emitter;