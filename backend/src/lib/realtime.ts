import type { NotificationItem } from '@/types';

export type RealtimeEvent =
  | {
      type: 'notification:created';
      payload: NotificationItem;
    }
  | {
      type: 'report:updated';
      payload: {
        report_id: string;
        status: string;
      };
    }
  | {
      type: 'heartbeat';
      payload: { ts: string };
    };

type Listener = (event: RealtimeEvent) => void;

interface RealtimeBus {
  userListeners: Map<string, Set<Listener>>;
}

declare global {
  var __wildguardRealtimeBus: RealtimeBus | undefined;
}

function getBus(): RealtimeBus {
  if (!globalThis.__wildguardRealtimeBus) {
    globalThis.__wildguardRealtimeBus = {
      userListeners: new Map<string, Set<Listener>>(),
    };
  }
  return globalThis.__wildguardRealtimeBus;
}

export function subscribeUserEvents(userId: string, listener: Listener): () => void {
  const bus = getBus();
  let set = bus.userListeners.get(userId);
  if (!set) {
    set = new Set<Listener>();
    bus.userListeners.set(userId, set);
  }
  set.add(listener);

  return () => {
    const current = bus.userListeners.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      bus.userListeners.delete(userId);
    }
  };
}

export function emitToUser(userId: string, event: RealtimeEvent): void {
  const bus = getBus();
  const listeners = bus.userListeners.get(userId);
  if (!listeners || listeners.size === 0) return;

  for (const listener of listeners) {
    try {
      listener(event);
    } catch (err) {
      console.error('[WildGuard Realtime] Listener error:', err);
    }
  }
}

export function broadcastToConnectedUsers(event: RealtimeEvent): void {
  const bus = getBus();
  for (const listeners of bus.userListeners.values()) {
    for (const listener of listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('[WildGuard Realtime] Broadcast error:', err);
      }
    }
  }
}
