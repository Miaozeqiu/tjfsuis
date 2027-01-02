// Exercise voluntary leave, a missing Close, and an immediate rejoin
// without waiting for a live room or changing the browser's network.
async page =>
  page.evaluate(async () => {
    const { Room, roomState } = await import('/src/online/session.ts')
    const native = window.WebSocket
    const sockets = []
    window.WebSocket = class {
      static OPEN = 1
      readyState = 0
      leaves = 0
      closes = []
      constructor() {
        sockets.push(this)
      }
      send(data) {
        if (this.readyState !== 1) throw Error('Sent after closing')
        if (data instanceof ArrayBuffer && !data.byteLength) this.leaves++
      }
      close(code) {
        this.closes.push(code)
        this.finish()
      }
      finish() {
        this.readyState = 3
        this.onclose?.()
      }
    }
    try {
      const state = roomState()
      const room = new Room('cs2', state, 'ws://localhost/')
      function join() {
        room.open('new', 0)
        const socket = sockets.at(-1)
        socket.readyState = WebSocket.OPEN
        socket.onopen()
        return socket
      }
      const acknowledged = join()
      room.close()
      room.close()
      if (state.status !== 'off' || acknowledged.leaves !== 1 || acknowledged.closes.length)
        throw Error('Client raced the server or sent duplicate leave')
      const silent = join()
      const current = join()
      acknowledged.finish()
      if (silent.leaves !== 1 || silent.closes.length) throw Error('Missing leave grace period')
      await new Promise(resolve => setTimeout(resolve, 1150))
      if (silent.closes.length !== 1 || silent.closes[0] !== 1000) throw Error('Missing fallback')
      if (acknowledged.closes.length || current.closes.length || state.status !== 'joining' || sockets.length !== 3)
        throw Error('Old socket affected new session')
      room.close()
      current.finish()
      room.open('new', 0)
      const pending = sockets.at(-1)
      room.close()
      if (pending.leaves || pending.closes.length !== 1 || state.status !== 'off')
        throw Error('Left a pending socket alive')
      return { sockets: sockets.length, fallback: silent.closes[0], remaining: state.status }
    } finally {
      window.WebSocket = native
    }
  })
