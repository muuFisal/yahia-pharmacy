import type { ImageState } from './settings.types';

function append(form: FormData, key: string, value: unknown): void {
  if (value === null || value === undefined) form.append(key, '');
  else if (value instanceof File) form.append(key, value);
  else if (typeof value === 'boolean') form.append(key, value ? '1' : '0');
  else if (Array.isArray(value)) value.forEach((item, index) => append(form, `${key}[${index}]`, item));
  else if (typeof value === 'object') {
    Object.entries(value).forEach(([child, item]) => append(form, `${key}[${child}]`, item));
  } else form.append(key, String(value));
}

/** Laravel-style bracket notation (`colors[light][primary]`); booleans as 1/0; null as an empty string. */
export function toFormData(fields: Record<string, unknown>): FormData {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => append(form, key, value));
  return form;
}

/** The upload / `{key}_remove` fields for one image control (nothing when untouched). */
export function imageFields(key: string, image: ImageState): Record<string, unknown> {
  if (image.file) return { [key]: image.file };
  if (image.remove) return { [`${key}_remove`]: true };
  return {};
}

export const toImageState = (url: string | null): ImageState => ({ url, file: null, remove: false });

/** Every active locale is sent (blank included) so clearing works; other stored locales are kept as they are. */
export function translationPayload(map: Record<string, string>, codes: readonly string[]): Record<string, string> {
  const all = new Set([...codes, ...Object.keys(map)]);
  return Object.fromEntries([...all].map((code) => [code, map[code]?.trim() ?? '']));
}
