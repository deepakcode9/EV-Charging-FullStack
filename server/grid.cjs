const { eventBus } = require('./events.cjs');

function registerGridRoutes(app, { loadDb, saveDb, authenticateToken, requireRole }) {
  // 1. Get Grid Metrics & Substation Load
  app.get('/api/grid/metrics', (_req, res) => {
    const db = loadDb();
    const activeSessions = (db.sessions || []).filter(s => s.status === 'active');
    const totalActiveDemandKw = activeSessions.reduce((acc, s) => acc + (s.current_power_kw || 0), 0);

    const hour = new Date().getHours();
    const isPeakHours = (hour >= 18 && hour <= 22) || (hour >= 8 && hour <= 11);

    const metrics = {
      transformer_capacity_kw: db.grid_metrics?.transformer_capacity_kw || 250,
      current_active_demand_kw: Math.round(totalActiveDemandKw),
      available_headroom_kw: Math.max(0, (db.grid_metrics?.transformer_capacity_kw || 250) - Math.round(totalActiveDemandKw)),
      grid_frequency_hz: 50.0 + (Math.random() - 0.5) * 0.08,
      power_factor: 0.98,
      peak_hours: isPeakHours,
      safety_headroom_percent: db.grid_metrics?.safety_headroom_percent || 15,
      active_charging_bays: activeSessions.length,
      grid_status: totalActiveDemandKw > (db.grid_metrics?.transformer_capacity_kw || 250) * 0.85 ? 'HIGH_LOAD_WARNING' : 'HEALTHY_NORMAL',
      updated_at: new Date().toISOString()
    };

    return res.json(metrics);
  });

  // 2. Adjust Grid Throttle & Peak Shaving Limit (Operator / Admin)
  app.post('/api/grid/throttle', authenticateToken, requireRole('station_owner', 'admin'), (req, res) => {
    const { transformerCapacityKw, safetyHeadroomPercent, maxPowerPerBayKw } = req.body;

    const db = loadDb();
    db.grid_metrics = db.grid_metrics || {};

    if (transformerCapacityKw) {
      db.grid_metrics.transformer_capacity_kw = Number(transformerCapacityKw);
    }
    if (safetyHeadroomPercent) {
      db.grid_metrics.safety_headroom_percent = Number(safetyHeadroomPercent);
    }
    if (maxPowerPerBayKw) {
      db.grid_metrics.max_power_per_bay_kw = Number(maxPowerPerBayKw);
    }
    db.grid_metrics.updated_at = new Date().toISOString();
    saveDb(db);

    eventBus.broadcast('grid_throttle_update', db.grid_metrics);

    return res.json({
      success: true,
      message: 'Grid load-balancing parameters updated.',
      grid_metrics: db.grid_metrics
    });
  });

  // 3. 24-Hour Grid Demand Curve (Simulation based on typical Indian urban charging habits)
  app.get('/api/grid/demand-curve', (_req, res) => {
    const hourlyCurve = [
      { hour: '00:00', loadKw: 45, tariffMultiplier: 0.8, isGreen: true },
      { hour: '02:00', loadKw: 32, tariffMultiplier: 0.8, isGreen: true },
      { hour: '04:00', loadKw: 28, tariffMultiplier: 0.8, isGreen: true },
      { hour: '06:00', loadKw: 65, tariffMultiplier: 1.0, isGreen: false },
      { hour: '08:00', loadKw: 145, tariffMultiplier: 1.2, isGreen: false },
      { hour: '10:00', loadKw: 180, tariffMultiplier: 1.2, isGreen: false },
      { hour: '12:00', loadKw: 120, tariffMultiplier: 1.0, isGreen: true }, // Solar peak
      { hour: '14:00', loadKw: 110, tariffMultiplier: 1.0, isGreen: true }, // Solar peak
      { hour: '16:00', loadKw: 135, tariffMultiplier: 1.0, isGreen: false },
      { hour: '18:00', loadKw: 215, tariffMultiplier: 1.3, isGreen: false }, // Evening peak
      { hour: '20:00', loadKw: 240, tariffMultiplier: 1.3, isGreen: false }, // Peak demand
      { hour: '22:00', loadKw: 160, tariffMultiplier: 1.0, isGreen: false }
    ];

    return res.json({
      curve: hourlyCurve,
      solar_hours: ['11:00', '12:00', '13:00', '14:00'],
      peak_hours: ['18:00', '19:00', '20:00', '21:00']
    });
  });
}

module.exports = {
  registerGridRoutes
};
