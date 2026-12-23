/**
 * In-place radix-2 complex FFT (iterative Cooley–Tukey), on separate real and imaginary arrays.
 * The length must be a power of two. `inverse` uses e^{+i…} and does not divide by n.
 */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length
  if (n & (n - 1)) throw new RangeError('FFT length must be a power of two')
  // Bit-reversal permutation.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      let t = re[i]!
      re[i] = re[j]!
      re[j] = t
      t = im[i]!
      im[i] = im[j]!
      im[j] = t
    }
  }
  const sign = inverse ? 1 : -1
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    const half = len >> 1
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < half; k++) {
        const a = i + k
        const b = a + half
        const xr = re[b]! * cr - im[b]! * ci
        const xi = re[b]! * ci + im[b]! * cr
        re[b] = re[a]! - xr
        im[b] = im[a]! - xi
        re[a] = re[a]! + xr
        im[a] = im[a]! + xi
        const t = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = t
      }
    }
  }
}

/** 2D FFT of an n × n array stored row by row: rows, then columns. */
export function fft2(re: Float64Array, im: Float64Array, n: number, inverse = false): void {
  const rr = new Float64Array(n)
  const ri = new Float64Array(n)
  for (let y = 0; y < n; y++) {
    const o = y * n
    for (let x = 0; x < n; x++) {
      rr[x] = re[o + x]!
      ri[x] = im[o + x]!
    }
    fft(rr, ri, inverse)
    for (let x = 0; x < n; x++) {
      re[o + x] = rr[x]!
      im[o + x] = ri[x]!
    }
  }
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      rr[y] = re[y * n + x]!
      ri[y] = im[y * n + x]!
    }
    fft(rr, ri, inverse)
    for (let y = 0; y < n; y++) {
      re[y * n + x] = rr[y]!
      im[y * n + x] = ri[y]!
    }
  }
}
