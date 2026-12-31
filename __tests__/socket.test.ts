jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const mockHandlers: Record<string, (...args: any[]) => void> = {};
const mockSocket = {
  id: 'socket-1',
  connected: true,
  auth: {} as Record<string, any>,
  on: jest.fn((event: string, cb: (...args: any[]) => void) => {
    mockHandlers[event] = cb;
  }),
  off: jest.fn(),
  emit: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
};

const mockAppStateListeners = new Set<(state: string) => void>();
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: jest.fn((_event: string, cb: (state: string) => void) => {
      mockAppStateListeners.add(cb);
      return { remove: jest.fn(() => mockAppStateListeners.delete(cb)) };
    }),
  },
}));

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => mockSocket),
}));

import { io } from 'socket.io-client';
import { initSocket, disconnectSocket, joinSubjectRoom, leaveSubjectRoom, useSocketStatus } from '../services/socket';

const emitted = (event: string) => mockSocket.emit.mock.calls.filter(([name]) => name === event);

describe('subject rooms', () => {
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    disconnectSocket();
    mockSocket.connected = true;
    mockSocket.emit.mockClear();
    initSocket('token');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('joins a room once even when two screens need it', () => {
    joinSubjectRoom('5');
    joinSubjectRoom('5');

    expect(emitted('join_subject')).toEqual([['join_subject', { subjectId: '5' }]]);
  });

  it('stays in the room until the last screen leaves', () => {
    joinSubjectRoom('5'); // home screen
    joinSubjectRoom('5'); // attendance screen

    leaveSubjectRoom('5'); // attendance screen closes
    expect(emitted('leave_subject')).toHaveLength(0);

    leaveSubjectRoom('5'); // home screen lets go too
    expect(emitted('leave_subject')).toEqual([['leave_subject', { subjectId: '5' }]]);
  });

  it('re-joins every room after a reconnect', () => {
    joinSubjectRoom('5');
    joinSubjectRoom('9');
    mockSocket.emit.mockClear();

    mockHandlers.connect();

    expect(emitted('join_subject')).toEqual([
      ['join_subject', { subjectId: '5' }],
      ['join_subject', { subjectId: '9' }],
    ]);
  });

  it('remembers a room requested while offline and joins it on connect', () => {
    mockSocket.connected = false;
    joinSubjectRoom('7');
    expect(emitted('join_subject')).toHaveLength(0);

    mockSocket.connected = true;
    mockHandlers.connect();

    expect(emitted('join_subject')).toEqual([['join_subject', { subjectId: '7' }]]);
  });

  it('forgets all rooms on logout', () => {
    joinSubjectRoom('5');
    disconnectSocket();
    initSocket('another-token');
    mockSocket.emit.mockClear();

    mockHandlers.connect();

    expect(emitted('join_subject')).toHaveLength(0);
  });

  it('ignores an empty subject id', () => {
    joinSubjectRoom('');
    leaveSubjectRoom('');

    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  it('configures infinite reconnect attempts with capped backoff', () => {
    expect(io).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 20000,
      })
    );
  });

  it('tracks connection state across connect, disconnect, and logout', () => {
    mockHandlers.connect();
    expect(useSocketStatus.getState().isConnected).toBe(true);

    mockHandlers.disconnect('transport close');
    expect(useSocketStatus.getState().isConnected).toBe(false);

    mockHandlers.connect();
    expect(useSocketStatus.getState().isConnected).toBe(true);

    disconnectSocket();
    expect(useSocketStatus.getState().isConnected).toBe(false);
  });

  it('pauses on background and reconnects on active without forgetting rooms', () => {
    joinSubjectRoom('12');
    mockSocket.disconnect.mockClear();
    mockSocket.connect.mockClear();

    mockAppStateListeners.forEach((cb) => cb('background'));
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);

    mockSocket.connected = false;
    mockAppStateListeners.forEach((cb) => cb('active'));
    expect(mockSocket.connect).toHaveBeenCalledTimes(1);

    mockSocket.connected = true;
    mockSocket.emit.mockClear();
    mockHandlers.connect();
    expect(emitted('join_subject')).toEqual([['join_subject', { subjectId: '12' }]]);
  });
});
