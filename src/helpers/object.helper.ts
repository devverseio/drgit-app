export const merge = <T extends object>(...objects: T[]): T =>
  objects.reduce((accumulator, current) => {
    Object.keys(current).forEach((key) => {
      const accValue = accumulator[key as keyof T];
      const curValue = current[key as keyof T];

      if (isPlainObject(accValue) && isPlainObject(curValue)) {
        // Recursively merge nested objects
        accumulator[key as keyof T] = merge(accValue, curValue);
      } else {
        // Overwrite with current value
        accumulator[key as keyof T] = curValue;
      }
    });

    return accumulator;
  }, {} as T);

const isPlainObject = (obj: unknown): obj is object =>
  obj !== null && typeof obj === 'object' && obj.constructor === Object;
