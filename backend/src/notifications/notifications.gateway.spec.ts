import { verifyToken } from '@clerk/backend';
import { NotificationsGateway } from './notifications.gateway';

jest.mock('@clerk/backend', () => ({
  verifyToken: jest.fn(),
}));

const verifyTokenMock = jest.mocked(verifyToken);

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;

  beforeEach(() => {
    gateway = new NotificationsGateway();
    jest.clearAllMocks();
  });

  it('joins user and org rooms after Clerk authentication', async () => {
    verifyTokenMock.mockResolvedValue({
      sub: 'user_1',
      org_id: 'org_1',
    } as never);
    const client = makeClient({ token: 'jwt' });

    await gateway.handleConnection(client);

    expect(client.join).toHaveBeenCalledWith('user:user_1');
    expect(client.join).toHaveBeenCalledWith('org:org_1');
    expect(client.disconnect).not.toHaveBeenCalled();
  });

  it('disconnects sockets without a token', async () => {
    const client = makeClient({});

    await gateway.handleConnection(client);

    expect(verifyTokenMock).not.toHaveBeenCalled();
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('disconnects sockets when Clerk rejects the token', async () => {
    verifyTokenMock.mockRejectedValue(new Error('expired'));
    const client = makeClient({ token: 'jwt' });

    await gateway.handleConnection(client);

    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('emits notification and unread events into the user room', () => {
    const emit = jest.fn();
    const to = jest.fn().mockReturnValue({ emit });
    Object.defineProperty(gateway, 'server', {
      value: { to },
    });

    gateway.emitNotification(
      'user_1',
      {
        id: 'notif_1',
        type: 'GENERIC',
        title: 'Heads up',
        body: 'Body',
        link: null,
        read: false,
        createdAt: '2026-05-31T08:00:00.000Z',
      },
      { unread: 3 },
    );

    expect(to).toHaveBeenCalledWith('user:user_1');
    expect(emit).toHaveBeenCalledWith(
      'notification:new',
      expect.objectContaining({ id: 'notif_1' }),
    );
    expect(emit).toHaveBeenCalledWith('notification:unread', { unread: 3 });
  });
});

function makeClient(input: { token?: string }) {
  return {
    handshake: {
      auth: input.token ? { token: input.token } : {},
      headers: {},
    },
    data: {},
    join: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  } as unknown as Parameters<NotificationsGateway['handleConnection']>[0];
}
