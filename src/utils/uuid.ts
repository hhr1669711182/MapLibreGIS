import { v4 as uuidv4 } from "uuid";
export function uid(prefix = "id"): string {
  return prefix + String.fromCharCode(45) + uuidv4();
}
export { uuidv4 };