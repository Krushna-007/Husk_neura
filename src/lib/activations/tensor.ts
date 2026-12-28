/** Layer outputs as flat arrays, channels last like Keras, without the batch. */
export interface Tensor {
  shape: number[];
  data: Float32Array;
}

export const sizeOf = (shape: number[]) => shape.reduce((total, n) => total * n, 1);

export const createTensor = (shape: number[]): Tensor => ({
  shape,
  data: new Float32Array(sizeOf(shape)),
});

/** The largest magnitude, for scaling values to brightness. */
export function peakOf(data: ArrayLike<number>): number {
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  return peak || 1;
}
