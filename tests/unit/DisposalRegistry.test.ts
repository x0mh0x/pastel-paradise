import { describe, expect, it } from 'vitest';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';

describe('DisposalRegistry', () => {
  it('disposes tracked resources and callbacks exactly once', () => {
    const registry = new DisposalRegistry();
    let geometryDisposals = 0;
    let materialDisposals = 0;
    let cleanups = 0;

    registry.track({ dispose: () => (geometryDisposals += 1) });
    registry.track({ dispose: () => (materialDisposals += 1) });
    const cancelCleanup = registry.onDispose(() => (cleanups += 1));
    cancelCleanup();
    registry.onDispose(() => (cleanups += 1));

    expect(registry.size).toBe(3);
    registry.dispose();
    registry.dispose();
    expect(registry.disposed).toBe(true);
    expect(geometryDisposals).toBe(1);
    expect(materialDisposals).toBe(1);
    expect(cleanups).toBe(1);
    expect(registry.size).toBe(0);
    expect(() => registry.track({ dispose: () => undefined })).toThrow(/disposed/i);
  });
});
