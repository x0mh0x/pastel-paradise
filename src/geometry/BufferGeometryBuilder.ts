import { BufferGeometry, Float32BufferAttribute } from 'three';

export type Vec2Tuple = readonly [number, number];
export type Vec3Tuple = readonly [number, number, number];

export interface VertexDefinition {
  position: Vec3Tuple;
  normal?: Vec3Tuple;
  uv?: Vec2Tuple;
  color?: Vec3Tuple;
}

/**
 * Low-level indexed geometry assembler.
 *
 * Higher-level generators (parametric surfaces, sweeps, ribbons) compose this
 * builder so attribute layout and bounding-volume maintenance stay consistent.
 */
export class BufferGeometryBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private normalCount = 0;
  private uvCount = 0;
  private colorCount = 0;

  get vertexCount(): number {
    return this.positions.length / 3;
  }

  addVertex(vertex: VertexDefinition): number {
    const index = this.vertexCount;
    this.positions.push(...vertex.position);

    if (vertex.normal) {
      this.normals.push(...vertex.normal);
      this.normalCount += 1;
    }
    if (vertex.uv) {
      this.uvs.push(...vertex.uv);
      this.uvCount += 1;
    }
    if (vertex.color) {
      this.colors.push(...vertex.color);
      this.colorCount += 1;
    }
    return index;
  }

  addTriangle(a: number, b: number, c: number): this {
    this.indices.push(a, b, c);
    return this;
  }

  addQuad(a: number, b: number, c: number, d: number): this {
    this.indices.push(a, b, c, a, c, d);
    return this;
  }

  build(): BufferGeometry {
    const count = this.vertexCount;
    if (count === 0) {
      throw new Error('Cannot build a BufferGeometry with no vertices.');
    }
    if (this.normalCount !== 0 && this.normalCount !== count) {
      throw new Error('Every vertex must define a normal when any vertex defines one.');
    }
    if (this.uvCount !== 0 && this.uvCount !== count) {
      throw new Error('Every vertex must define UV coordinates when any vertex defines them.');
    }
    if (this.colorCount !== 0 && this.colorCount !== count) {
      throw new Error('Every vertex must define a color when any vertex defines one.');
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    if (this.normalCount > 0) {
      geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    }
    if (this.uvCount > 0) {
      geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    }
    if (this.colorCount > 0) {
      geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    }
    if (this.indices.length > 0) {
      geometry.setIndex(this.indices);
    }
    if (this.normalCount === 0) {
      geometry.computeVertexNormals();
    }

    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}
