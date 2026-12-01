import { invalid } from "./errors";
export type Dictionary = Record<string, unknown>;
export type Rule = (value: unknown, path: string) => unknown;
const forbidden = new Set(["__proto__", "constructor", "prototype"]);
const owns = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);
export function plain(value: unknown, path: string): Dictionary {
  if (value === null || typeof value !== "object" ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) invalid(path);
  const obj = value as Dictionary;
  if (Reflect.ownKeys(obj).length > 128) invalid(path);
  for (const key of Reflect.ownKeys(obj)) {
    if (typeof key !== "string" || forbidden.has(key)) invalid(path);
    const descriptor = Object.getOwnPropertyDescriptor(obj, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) invalid(path);
  }
  return obj;
}
export const object = (shape: Record<string, Rule>, required: readonly string[] = []): Rule => (value, path) => {
  const input = plain(value, path), out: Dictionary = {};
  for (const key of Object.keys(input)) {
    if (!owns(shape, key)) invalid(path + ".<unknown>");
    if (input[key] !== undefined) out[key] = shape[key](input[key], path + "." + key);
  }
  for (const key of required) if (!owns(out, key)) invalid(path + "." + key);
  return out;
};
export const oneOf = (...values: string[]): Rule => (v,p) => typeof v === "string" && values.includes(v) ? v : invalid(p);
export const bool: Rule = (v,p) => typeof v === "boolean" ? v : invalid(p);
export const number = (min: number, max: number, integer = false): Rule => (v,p) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max && (!integer || Number.isInteger(v)) ? v : invalid(p);
export const string = (max: number, nonblank = false): Rule => (v,p) =>
  typeof v === "string" && v.length <= max && (!nonblank || v.trim().length > 0) ? v : invalid(p);
export const nullable = (rule: Rule): Rule => (v,p) => v === null ? null : rule(v,p);
export const array = (rule: Rule, min: number, max: number): Rule => (v,p) => {
  if (!Array.isArray(v) || v.length < min || v.length > max || Reflect.ownKeys(v).length !== v.length + 1) invalid(p);
  const out: unknown[] = [];
  for (let i = 0; i < v.length; i++) {
    const d = Object.getOwnPropertyDescriptor(v, String(i));
    if (!d || !("value" in d)) invalid(p);
    out.push(rule(d.value, p + "[]"));
  }
  return out;
};
export const identifier: Rule = (v,p) =>
  typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(v) && !forbidden.has(v) ? v : invalid(p);
export const resourceName: Rule = (v,p) =>
  typeof v === "string" && /^[a-z][a-z0-9_]{0,127}$/.test(v) ? v : invalid(p);
export const bundledName: Rule = (v,p) =>
  typeof v === "string" && /^[A-Za-z0-9_][A-Za-z0-9_. -]{0,127}$/.test(v) && !v.includes("..") ? v : invalid(p);
export const color: Rule = (v,p) => typeof v === "string" && /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v.toUpperCase() : invalid(p);
export const width: Rule = (v,p) => {
  if (v === "full") return v;
  if (typeof v === "string" && /^(?:\d{1,3})(?:\.\d{1,2})?%$/.test(v)) {
    const n = Number(v.slice(0,-1));
    if (n > 0 && n <= 100) return String(n) + "%";
  }
  return number(1,4096)(v,p);
};
const inset = number(0,512);
export const insets: Rule = (v,p) => typeof v === "number" ? inset(v,p) : object({top:inset,right:inset,bottom:inset,left:inset})(v,p);
export const named = (rule: Rule): Rule => (v,p) => {
  const obj = plain(v,p), out: Dictionary = {};
  if (Object.keys(obj).length > 32) invalid(p);
  for (const key of Object.keys(obj)) {
    identifier(key,p + ".<name>");
    if (obj[key] !== undefined) out[key] = rule(obj[key],p + ".<appearance>");
  }
  return out;
};
// Only call on already validated JSON. Clone all incoming containers; arrays replace.
export function merge(...sources: Dictionary[]): Dictionary {
  const out: Dictionary = {};
  for (const source of sources) {
    for (const key of Object.keys(source)) {
      const value = source[key];
      if (value === undefined) continue;
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        const prior = out[key];
        out[key] = merge(prior && typeof prior === "object" && !Array.isArray(prior) ? prior as Dictionary : {}, value as Dictionary);
      } else if (Array.isArray(value)) {
        out[key] = value.map(item => item && typeof item === "object" && !Array.isArray(item) ? merge(item as Dictionary) : item);
      } else out[key] = value;
    }
  }
  return out;
}
export function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value as Dictionary).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
