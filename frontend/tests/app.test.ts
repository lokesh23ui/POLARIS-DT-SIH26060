import { describe, expect, it } from 'vitest';
import { OfflineQueuedError } from '../src/services/api';

describe('POLARIS-DT Frontend Services', () => {
  it('constructs OfflineQueuedError with eventId', () => {
    const err = new OfflineQueuedError('evt-123456');
    expect(err.name).toBe('OfflineQueuedError');
    expect(err.eventId).toBe('evt-123456');
    expect(err.message).toContain('evt-123456');
  });
});
