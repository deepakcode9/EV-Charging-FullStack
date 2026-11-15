// Real-Time Server-Sent Events (SSE) Event Bus
class EventBus {
  constructor() {
    this.clients = new Set();
  }

  addClient(res) {
    this.clients.add(res);
    res.on('close', () => {
      this.clients.delete(res);
    });
  }

  broadcast(eventType, payload) {
    const data = JSON.stringify({ type: eventType, data: payload, timestamp: new Date().toISOString() });
    for (const client of this.clients) {
      try {
        client.write(`event: ${eventType}\ndata: ${data}\n\n`);
      } catch (err) {
        this.clients.delete(client);
      }
    }
  }

  clientCount() {
    return this.clients.size;
  }
}

const eventBus = new EventBus();

function registerEventsRoutes(app) {
  app.get('/api/events/stream', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    res.write(`data: ${JSON.stringify({ type: 'connected', message: 'EV CSMS SSE Stream connected', time: new Date().toISOString() })}\n\n`);
    eventBus.addClient(res);

    // Keepalive ping every 25s
    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch (e) {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
    });
  });

  app.get('/api/events/status', (_req, res) => {
    res.json({
      active_subscribers: eventBus.clientCount(),
      status: 'operational',
      server_time: new Date().toISOString()
    });
  });
}

module.exports = {
  eventBus,
  registerEventsRoutes
};
