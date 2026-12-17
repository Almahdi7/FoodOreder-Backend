import { Schema } from 'mongoose';

type JsonObject = Record<string, unknown>;

interface ToJsonOptions {
  virtuals?: boolean;
  versionKey?: boolean;
  transform?: (
    doc: unknown,
    ret: JsonObject,
    options?: unknown,
  ) => JsonObject | void;
}

export function toJsonPlugin(schema: Schema): void {
  const existing = schema.get('toJSON') as ToJsonOptions | boolean | undefined;
  const existingOptions =
    existing && typeof existing === 'object' ? existing : undefined;
  const existingTransform = existingOptions?.transform;

  schema.set('toJSON', {
    ...existingOptions,
    virtuals: true,
    versionKey: false,
    transform: (doc: unknown, ret: JsonObject) => {
      const transformed = existingTransform?.(doc, ret) ?? ret;
      if (transformed._id !== undefined) {
        const id = transformed._id as { toString?: () => string } | undefined;
        transformed.id = id?.toString?.() ?? transformed._id;
      }
      delete transformed._id;
      delete transformed.__v;
      delete transformed.updatedAt;
      return transformed;
    },
  });
}
