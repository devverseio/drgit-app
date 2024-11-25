/* eslint-disable @typescript-eslint/no-explicit-any */
import { vi } from 'vitest';
import { UserErrorEvent, UserErrorListener } from '../../../src/events';
import { ErrorService, MailService, QueueService } from '../../../src/services';

describe('UserErrorListener', () => {
  it('should listen to user error events when initialized', () => {
    const mockEvent = { onErrorEvent: vi.fn() };
    vi.spyOn(UserErrorEvent, 'getInstance').mockReturnValue(mockEvent as any);

    const listener = new UserErrorListener();
    listener.listen();

    expect(mockEvent.onErrorEvent).toHaveBeenCalledWith(expect.any(Function));
  });

  it('should send emails to all configured owners when error occurs', async () => {
    const mockQueue = { schedule: vi.fn().mockImplementation((task) => task()) };
    const mockMailService = {
      send: vi.fn().mockImplementation(() => Promise.resolve())
    };
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);
    vi.spyOn(MailService, 'getInstance').mockResolvedValue(mockMailService as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: ['owner1@example.com', 'owner2@example.com']
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } };

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockQueue.schedule).toHaveBeenCalledTimes(2);
    expect(mockMailService.send).toHaveBeenCalledWith('owner1@example.com', 'Something went wrong', expect.any(Object));
    expect(mockMailService.send).toHaveBeenCalledWith('owner2@example.com', 'Something went wrong', expect.any(Object));
  });

  it('should schedule email sending tasks correctly', async () => {
    const mockQueue = { schedule: vi.fn().mockImplementation((task) => task()) };
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: ['owner@example.com']
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } };

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockQueue.schedule).toHaveBeenCalledWith(expect.any(Function));
  });

  it('should retrieve MailService instance and use it to send emails', async () => {
    const mockQueue = { schedule: vi.fn().mockImplementation((task) => task()) };
    const mockMailService = {
      send: vi.fn().mockImplementation(() => Promise.resolve())
    };
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);
    vi.spyOn(MailService, 'getInstance').mockResolvedValue(mockMailService as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: ['owner@example.com']
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } };

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockMailService.send).toHaveBeenCalledWith('owner@example.com', 'Something went wrong', expect.any(Object));
  });

  it('should handle errors during email sending using ErrorService', async () => {
    const mockQueue = { schedule: vi.fn().mockRejectedValue(new Error('Send failed')) };
    const mockHandleError = vi.spyOn(ErrorService, 'handleError').mockImplementation(() => {});
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: ['owner@example.com']
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } };

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockHandleError).toHaveBeenCalledWith(expect.any(Error), config, 'http://repo.url');
  });

  it('should not send emails when no configured email owners in the config', async () => {
    const mockQueue = { schedule: vi.fn() };
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: []
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } };

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockQueue.schedule).not.toHaveBeenCalled();
  });

  it('should handle partial failures in email sending', async () => {
    const mockQueue = { schedule: vi.fn().mockImplementation((task) => task()) };
    const mockMailService = {
      send: vi.fn().mockImplementation((to) => {
        if (to === 'fail@example.com') {
          throw new Error('Send failed');
        }
        return Promise.resolve();
      })
    };
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);
    vi.spyOn(MailService, 'getInstance').mockResolvedValue(mockMailService as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: ['success@example.com', 'fail@example.com']
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } };

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockMailService.send).toHaveBeenCalledWith(
      'success@example.com',
      'Something went wrong',
      expect.any(Object)
    );
    expect(mockMailService.send).toHaveBeenCalledWith('fail@example.com', 'Something went wrong', expect.any(Object));
  });

  it('should handle errors with no cause gracefully', async () => {
    const mockQueue = { schedule: vi.fn().mockResolvedValue(undefined) };
    vi.spyOn(QueueService, 'getInstance').mockReturnValue(mockQueue as any);

    const listener = new UserErrorListener();
    const config = {
      debug: {
        enabled: true,
        integrations: {
          email: {
            enabled: true,
            severities: ['error'],
            owners: ['owner@example.com']
          }
        }
      }
    };
    const payload = { error: { severity: 'error', message: 'Test error' } }; // No cause provided

    await listener['handleUserErrorEvent'](payload, config, 'http://repo.url');

    expect(mockQueue.schedule).toHaveBeenCalledWith(expect.any(Function));
  });
});
