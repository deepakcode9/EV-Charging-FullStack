function generateOpenApiSpec() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'EV Charging Station Management System (CSMS) API',
      version: '2.4.0',
      description: 'Comprehensive, enterprise-grade REST & OCPP 2.0.1 Charging Station Management System API with Smart Grid, Wallet, Telemetry, and CDR billing engine.'
    },
    servers: [
      { url: 'http://localhost:5000', description: 'Local Development Server' },
      { url: 'http://127.0.0.1:5000', description: 'Local Loopback Server' }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Pass your JWT token obtained from /api/auth/login or /api/auth/signup'
        }
      }
    },
    paths: {
      '/api/auth/signup': {
        post: {
          summary: 'User Signup (Email + Password)',
          tags: ['Authentication'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password', 'full_name'],
                  properties: {
                    email: { type: 'string', example: 'driver@evcharge.in' },
                    password: { type: 'string', example: 'password123' },
                    full_name: { type: 'string', example: 'Rahul Sharma' },
                    phone: { type: 'string', example: '+919876543210' },
                    vehicle_details: { type: 'string', example: 'Tata Nexon EV Max' }
                  }
                }
              }
            }
          },
          responses: {
            201: { description: 'Account created with JWT token' },
            409: { description: 'Account already exists' }
          }
        }
      },
      '/api/auth/login': {
        post: {
          summary: 'User Login',
          tags: ['Authentication'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', example: 'driver@evcharge.in' },
                    password: { type: 'string', example: 'password123' }
                  }
                }
              }
            }
          },
          responses: {
            200: { description: 'Authenticated successfully with JWT' },
            401: { description: 'Invalid credentials' }
          }
        }
      },
      '/api/auth/me': {
        get: {
          summary: 'Get Current Authenticated User',
          tags: ['Authentication'],
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'User profile details' } }
        }
      },
      '/api/stations': {
        get: {
          summary: 'List All EV Charging Stations',
          tags: ['Charging Stations'],
          responses: { 200: { description: 'Array of charging stations with live occupancy' } }
        },
        post: {
          summary: 'Create New Station (Operator/Admin)',
          tags: ['Charging Stations'],
          security: [{ bearerAuth: [] }],
          responses: { 201: { description: 'Station created' } }
        }
      },
      '/api/stations/{id}': {
        get: {
          summary: 'Get Station Details by ID',
          tags: ['Charging Stations'],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Station details' }, 404: { description: 'Not found' } }
        }
      },
      '/api/stations/{id}/reviews': {
        get: {
          summary: 'Get Station Reviews and Ratings',
          tags: ['Reviews & Feedback'],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Reviews and average rating' } }
        },
        post: {
          summary: 'Submit Station Rating & Review',
          tags: ['Reviews & Feedback'],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 201: { description: 'Review posted' } }
        }
      },
      '/api/stations/{id}/report-fault': {
        post: {
          summary: 'Report Station Incident or Hardware Fault',
          tags: ['Incidents & Maintenance'],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 201: { description: 'Maintenance ticket created' } }
        }
      },
      '/api/bookings': {
        get: {
          summary: 'List Bookings',
          tags: ['Slot Bookings'],
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'Array of user bookings' } }
        },
        post: {
          summary: 'Reserve Charging Slot',
          tags: ['Slot Bookings'],
          security: [{ bearerAuth: [] }],
          responses: { 201: { description: 'Booking confirmed and email sent' } }
        }
      },
      '/api/bookings/{id}/cancel': {
        post: {
          summary: 'Cancel Booking',
          tags: ['Slot Bookings'],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Booking cancelled and slot restored' } }
        }
      },
      '/api/sessions': {
        get: {
          summary: 'List Charging Sessions',
          tags: ['Charging Sessions (CDRs)'],
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'Array of charging sessions' } }
        }
      },
      '/api/sessions/start': {
        post: {
          summary: 'Start Active Charging Session',
          tags: ['Charging Sessions (CDRs)'],
          security: [{ bearerAuth: [] }],
          responses: { 201: { description: 'Session initialized' } }
        }
      },
      '/api/sessions/{id}/stop': {
        post: {
          summary: 'Stop Charging Session & Generate Invoice',
          tags: ['Charging Sessions (CDRs)'],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Session completed with final CDR' } }
        }
      },
      '/api/sessions/{id}/invoice': {
        get: {
          summary: 'Get Electronic Tax Invoice (CDR)',
          tags: ['Charging Sessions (CDRs)'],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Tax invoice with CGST/SGST breakdown' } }
        }
      },
      '/api/ocpp/boot-notification': {
        post: {
          summary: 'OCPP BootNotification Handshake',
          tags: ['OCPP 2.0.1 Gateway'],
          responses: { 200: { description: 'EVSE registration accepted' } }
        }
      },
      '/api/ocpp/remote-start': {
        post: {
          summary: 'OCPP RemoteStartTransaction',
          tags: ['OCPP 2.0.1 Gateway'],
          security: [{ bearerAuth: [] }],
          responses: { 201: { description: 'Power flow initiated' } }
        }
      },
      '/api/ocpp/meter-values': {
        post: {
          summary: 'OCPP Ingest MeterValues Telemetry',
          tags: ['OCPP 2.0.1 Gateway'],
          responses: { 200: { description: 'Telemetry accepted' } }
        }
      },
      '/api/wallet': {
        get: {
          summary: 'Get Driver Wallet Balance',
          tags: ['Digital Wallet & Payments'],
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'Wallet balance and transaction count' } }
        }
      },
      '/api/wallet/topup': {
        post: {
          summary: 'Recharge EV Wallet',
          tags: ['Digital Wallet & Payments'],
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'Funds credited to wallet' } }
        }
      },
      '/api/grid/metrics': {
        get: {
          summary: 'Get Smart Grid Transformer Telemetry',
          tags: ['Smart Grid & Load Balancing'],
          responses: { 200: { description: 'Grid transformer load and frequency' } }
        }
      },
      '/api/analytics/overview': {
        get: {
          summary: 'CPO Network Analytics Overview',
          tags: ['Analytics & Business Intelligence'],
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'Total MWh, revenue, and active sessions' } }
        }
      },
      '/api/events/stream': {
        get: {
          summary: 'Real-Time Server-Sent Events (SSE) Stream',
          tags: ['Real-Time Events'],
          responses: { 200: { description: 'Live event stream' } }
        }
      },
      '/api/places/config': {
        get: {
          summary: 'Google Places Discovery Configuration',
          tags: ['Google Maps & Places Discovery'],
          responses: { 200: { description: 'API key status, default regions, and auto-sync state' } }
        }
      },
      '/api/places/sync-status': {
        get: {
          summary: 'Google Places Periodic Sync Status',
          tags: ['Google Maps & Places Discovery'],
          responses: { 200: { description: 'Current sync state, history, next sync countdown' } }
        }
      },
      '/api/places/sync': {
        post: {
          summary: 'Trigger Google Places Discovery & Deduplication Sync',
          tags: ['Google Maps & Places Discovery'],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    regions: { type: 'array' },
                    radiusMeters: { type: 'number', example: 15000 }
                  }
                }
              }
            }
          },
          responses: { 200: { description: 'Sync completed summary with new and updated counts' } }
        }
      },
      '/api/places/discover': {
        post: {
          summary: 'On-Demand Real-Time EV Station Discovery',
          tags: ['Google Maps & Places Discovery'],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    lat: { type: 'number', example: 28.6139 },
                    lng: { type: 'number', example: 77.2090 },
                    radiusMeters: { type: 'number', example: 15000 },
                    query: { type: 'string', example: 'Tata Power EV Hub' }
                  }
                }
              }
            }
          },
          responses: { 200: { description: 'Discovered stations with charger types, power, and availability' } }
        }
      },
      '/api/places/stations': {
        get: {
          summary: 'Get All Google Places Discovered Stations',
          tags: ['Google Maps & Places Discovery'],
          responses: { 200: { description: 'Filtered stations discovered via Google Places' } }
        }
      }
    }
  };
}

function registerDocsRoutes(app) {
  // 1. Raw OpenAPI Specification JSON
  app.get('/api/openapi.json', (_req, res) => {
    res.json(generateOpenApiSpec());
  });

  // 2. Interactive Swagger UI HTML Viewer
  app.get('/api/docs', (_req, res) => {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>EV Charge Hub — API Documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css" />
  <style>
    body { margin: 0; background: #0f172a; }
    .topbar { display: none !important; }
    .swagger-ui { max-width: 1200px; margin: 0 auto; padding: 20px; }
    .swagger-ui .info { margin: 20px 0; }
    .swagger-ui .info .title { color: #10b981; font-family: ui-sans-serif, system-ui; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  });
}

module.exports = {
  registerDocsRoutes,
  generateOpenApiSpec
};
