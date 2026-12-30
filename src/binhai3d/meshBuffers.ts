import { BufferAttribute } from 'three'

// Window surrounds and masonry are built in parallel across the campus.
// Append in bounded Float32 pages, then write each page into its final GPU
// attribute. A growing JS number[] otherwise lives beside its typed copy.
export class MeshFloats {
  private pages: Float32Array[] = []
  private cursor = 0
  length = 0

  push(...values: number[]) {
    let page = this.pages[this.pages.length - 1]
    for (let i = 0; i < values.length; i++) {
      if (!page || this.cursor === page.length) {
        page = new Float32Array(Math.min(16384, page ? page.length * 2 : 128))
        this.pages.push(page)
        this.cursor = 0
      }
      page[this.cursor++] = values[i]!
      this.length++
    }
  }

  write(output: Float32Array) {
    let offset = 0
    for (const page of this.pages) {
      const length = Math.min(page.length, this.length - offset)
      output.set(page.subarray(0, length), offset)
      offset += length
    }
    this.pages.length = this.length = this.cursor = 0
    return output
  }

  attribute(size: number) {
    return new BufferAttribute(this.write(new Float32Array(this.length)), size)
  }
}

// All faces have four independent vertices and the same winding. Generate
// the triangle list once at its final width, without a JS index accumulator.
export function quadIndex(vertices: number) {
  const data = vertices > 65535 ? new Uint32Array(vertices * 1.5) : new Uint16Array(vertices * 1.5)
  for (let k = 0, i = 0; k < vertices; k += 4) {
    data[i++] = k
    data[i++] = k + 1
    data[i++] = k + 2
    data[i++] = k
    data[i++] = k + 2
    data[i++] = k + 3
  }
  return new BufferAttribute(data, 1)
}
