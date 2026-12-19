export interface Disposable {
  dispose(): void;
}

/**
 * Owns the lifetime of GPU-backed and other disposable resources.
 *
 * Registries make teardown explicit and idempotent. A future streaming world
 * can keep one registry per region or asset bundle.
 */
export class DisposalRegistry implements Disposable {
  private readonly resources = new Set<Disposable>();
  private readonly cleanupCallbacks = new Set<() => void>();
  private isDisposed = false;

  get disposed(): boolean {
    return this.isDisposed;
  }

  get size(): number {
    return this.resources.size + this.cleanupCallbacks.size;
  }

  track<T extends Disposable>(resource: T): T {
    if (this.isDisposed) {
      throw new Error('Cannot track a resource after its registry has been disposed.');
    }
    this.resources.add(resource);
    return resource;
  }

  onDispose(callback: () => void): () => void {
    if (this.isDisposed) {
      callback();
      return () => undefined;
    }
    this.cleanupCallbacks.add(callback);
    return () => {
      this.cleanupCallbacks.delete(callback);
    };
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    for (const callback of this.cleanupCallbacks) {
      callback();
    }
    this.cleanupCallbacks.clear();

    for (const resource of this.resources) {
      resource.dispose();
    }
    this.resources.clear();
  }
}
