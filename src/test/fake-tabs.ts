/**
 * Nachbau von Web Locks und BroadcastChannel für Tests mit mehreren "Tabs" in
 * einem Prozess. Nur, was der Tab-Schutz braucht: exklusive Locks mit
 * `ifAvailable` und `steal`, Freigabe beim Beenden des Callbacks.
 */

interface Holder {
  abort: (error: Error) => void
}

export class FakeLocks {
  private holders = new Map<string, Holder>()

  isHeld(name: string): boolean {
    return this.holders.has(name)
  }

  request(name: string, options: LockOptions, callback: (lock: Lock | null) => unknown): Promise<unknown> {
    const current = this.holders.get(name)
    if (current && options.steal) {
      this.holders.delete(name)
      current.abort(new DOMException('Lock gestohlen', 'AbortError'))
    } else if (current && options.ifAvailable) {
      return Promise.resolve().then(() => callback(null))
    } else if (current) {
      throw new Error('FakeLocks: Warten auf einen Lock ist nicht nachgebaut')
    }

    return new Promise((resolve, reject) => {
      const holder: Holder = { abort: reject }
      this.holders.set(name, holder)
      void Promise.resolve()
        .then(() => callback({ name, mode: 'exclusive' } as Lock))
        .then(
          (value) => {
            if (this.holders.get(name) === holder) this.holders.delete(name)
            resolve(value)
          },
          (error: unknown) => {
            if (this.holders.get(name) === holder) this.holders.delete(name)
            reject(error instanceof Error ? error : new Error(String(error)))
          },
        )
    })
  }

  asManager(): LockManager {
    return this as unknown as LockManager
  }
}

type Listener = (event: MessageEvent) => void

export class FakeChannelHub {
  private channels = new Set<FakeChannel>()

  create = (name: string): BroadcastChannel => {
    const channel = new FakeChannel(name, this)
    this.channels.add(channel)
    return channel as unknown as BroadcastChannel
  }

  deliver(from: FakeChannel, data: unknown) {
    for (const channel of this.channels) {
      if (channel !== from && channel.name === from.name) channel.receive(data)
    }
  }

  remove(channel: FakeChannel) {
    this.channels.delete(channel)
  }
}

class FakeChannel {
  private listeners = new Set<Listener>()

  constructor(
    readonly name: string,
    private hub: FakeChannelHub,
  ) {}

  postMessage(data: unknown) {
    // Wie im Browser asynchron.
    queueMicrotask(() => this.hub.deliver(this, data))
  }

  addEventListener(_type: 'message', listener: Listener) {
    this.listeners.add(listener)
  }

  removeEventListener(_type: 'message', listener: Listener) {
    this.listeners.delete(listener)
  }

  receive(data: unknown) {
    for (const listener of [...this.listeners]) listener({ data } as MessageEvent)
  }

  close() {
    this.hub.remove(this)
  }
}
