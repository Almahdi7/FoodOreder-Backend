import type { Schema } from 'mongoose';

/**
 * Mongoose toJSON transform applied to every schema:
 * exposes `_id` as a string `id` and removes `_id` / `__v`.
 */
export function applyToJSON(schema: Schema): void {
  schema.set('toJSON', {
    transform(_doc, ret: Record<string, unknown>) {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  });
}
