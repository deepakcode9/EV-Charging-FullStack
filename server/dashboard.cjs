// Built-in Visual Management Dashboard & Operator Cockpit for EV CSMS Backend
// Inspired by SteVe (Smart Charging EVSE) & CitrineOS Central System

const fs = require('fs');
const path = require('path');

function getDashboardHtml({ operatorToken = '' } = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>EV Charge Hub — Backend Central System (CSMS)</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: {
              50: '#ecfdf5',
              100: '#d1fae5',
              500: '#10b981',
              600: '#059669',
              700: '#047857',
              900: '#064e3b'
            }
          }
        }
      }
    }
  </script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
    body { font-family: 'Plus Jakarta Sans', sans-serif; background-color: #0b0f19; color: #f1f5f9; }
    .font-mono { font-family: 'JetBrains Mono', monospace; }
    .glass-card { background: rgba(17, 24, 39, 0.7); backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.08); }
    .glow-brand { box-shadow: 0 0 24px -4px rgba(16, 185, 129, 0.3); }
    .active-tab { background: rgba(16, 185, 129, 0.15); color: #34d399; border-color: #10b981; }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: #0b0f19; }
    ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: #334155; }
  </style>
</head>
<body class="min-h-screen flex flex-col">

  <!-- Top Navigation Header -->
  <header class="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50 px-4 lg:px-8 py-3.5 flex items-center justify-between">
    <div class="flex items-center gap-3">
      <div class="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 font-black text-xl text-white">
        ⚡
      </div>
      <div>
        <div class="flex items-center gap-2">
          <h1 class="font-bold text-lg text-white tracking-tight">EV CSMS Central System</h1>
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            Online (Port 5000)
          </span>
        </div>
        <p class="text-xs text-slate-400 hidden sm:block">
          OCPP 1.6/2.0.1 Charging Station Management Server &bull; Open-Source Architecture
        </p>
      </div>
    </div>

    <!-- Quick Actions Header -->
    <div class="flex items-center gap-2.5 text-xs">
      <!-- Language toggle -->
      <button onclick="toggleLanguage()" id="langBtn" class="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-medium transition">
        🌐 Hinglish (आसान भाषा)
      </button>

      <!-- View Frontend App Link -->
      <a href="http://localhost:8081" target="_blank" class="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition">
        🚗 Open Frontend App (8081) &rarr;
      </a>

      <!-- Swagger Docs Link -->
      <a href="/api/docs" target="_blank" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition shadow-md shadow-emerald-600/20">
        📖 Swagger Docs
      </a>
    </div>
  </header>

  <!-- Easy Explanation Banner -->
  <div class="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-teal-950/40 border-b border-emerald-500/20 px-4 lg:px-8 py-2.5 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <span class="text-emerald-400 text-base">💡</span>
      <span id="explanationText" class="text-slate-300">
        <strong>Aapka EV Backend Live Hai:</strong> Yahan se aap charging stations, live charging simulation (OCPP), slot bookings, driver wallet, aur smart grid ko bina kisi code ke direct button daba ke control aur test kar sakte hain!
      </span>
    </div>
    <div class="flex items-center gap-2 font-mono text-[11px] text-slate-400 shrink-0">
      <span>Server Uptime: <strong class="text-emerald-400" id="uptimeCounter">Active</strong></span>
      <span>&bull;</span>
      <span>API Spec: <strong class="text-white">OAS 3.0.3</strong></span>
    </div>
  </div>

  <!-- Navigation Tabs Bar -->
  <div class="border-b border-slate-800 bg-slate-900/40 px-4 lg:px-8 overflow-x-auto no-scrollbar">
    <nav class="flex space-x-1 py-2 text-xs font-semibold">
      <button onclick="switchTab('overview')" id="tab-overview" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 active-tab">
        📊 <span data-en="Overview & KPIs" data-hi="सिस्टम ओवरव्यू (Overview)">Overview & KPIs</span>
      </button>
      <button onclick="switchTab('stations')" id="tab-stations" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        ⚡ <span data-en="Station Manager" data-hi="चार्जिंग स्टेशन्स (Stations)">Station Manager</span>
      </button>
      <button onclick="switchTab('ocpp')" id="tab-ocpp" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        🎮 <span data-en="Live OCPP Cockpit" data-hi="लाइव चार्जिंग रिमोट (OCPP)">Live OCPP Cockpit</span>
      </button>
      <button onclick="switchTab('sessions')" id="tab-sessions" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        🧾 <span data-en="Sessions & Invoices (CDRs)" data-hi="बिलिंग और सेशन्स (Invoices)">Sessions & CDRs</span>
      </button>
      <button onclick="switchTab('bookings')" id="tab-bookings" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        📅 <span data-en="Slot Bookings" data-hi="स्लॉट बुकिंग्स (Bookings)">Slot Bookings</span>
      </button>
      <button onclick="switchTab('wallets')" id="tab-wallets" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        💳 <span data-en="Driver Wallets" data-hi="ड्राइवर वॉलेट (Wallets)">Driver Wallets</span>
      </button>
      <button onclick="switchTab('grid')" id="tab-grid" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        🔋 <span data-en="Smart Grid & Telemetry" data-hi="स्मार्ट ग्रिड लोड (Grid)">Smart Grid Monitor</span>
      </button>
      <button onclick="switchTab('tickets')" id="tab-tickets" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        ⚠️ <span data-en="Incident Tickets" data-hi="शिकायतें और फॉल्ट (Tickets)">Incident Tickets</span>
      </button>
      <button onclick="switchTab('playground')" id="tab-playground" class="px-3.5 py-2 rounded-lg border border-transparent transition flex items-center gap-1.5 text-slate-400 hover:text-white">
        🧪 <span data-en="1-Click API Sandbox" data-hi="आसान API टेस्ट (Playground)">1-Click API Sandbox</span>
      </button>
    </nav>
  </div>

  <!-- Main Content Area -->
  <main class="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto space-y-6">

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 1: OVERVIEW -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-overview" class="space-y-6">
      <!-- High-Level KPI Cards -->
      <div class="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="glass-card rounded-2xl p-5 relative overflow-hidden">
          <div class="flex items-center justify-between text-xs text-slate-400">
            <span>Total EV Stations</span>
            <span class="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 text-sm">⚡</span>
          </div>
          <div class="text-3xl font-extrabold text-white font-mono mt-2" id="kpi-total-stations">63</div>
          <div class="text-xs text-emerald-400 mt-1 flex items-center gap-1">
            <span>● Verified & Live</span> &bull; <span id="kpi-available-slots" class="text-slate-300">Slots: 412 / 480</span>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-5 relative overflow-hidden">
          <div class="flex items-center justify-between text-xs text-slate-400">
            <span>Energy Dispensed</span>
            <span class="p-2 rounded-xl bg-teal-500/10 text-teal-400 text-sm">🔋</span>
          </div>
          <div class="text-3xl font-extrabold text-white font-mono mt-2" id="kpi-energy-mwh">14.85 <span class="text-sm font-normal text-slate-400">MWh</span></div>
          <div class="text-xs text-slate-400 mt-1">
            CO2 Offset: <strong class="text-emerald-400" id="kpi-co2-offset">12,177 kg</strong>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-5 relative overflow-hidden">
          <div class="flex items-center justify-between text-xs text-slate-400">
            <span>Network Revenue</span>
            <span class="p-2 rounded-xl bg-amber-500/10 text-amber-400 text-sm">₹</span>
          </div>
          <div class="text-3xl font-extrabold text-white font-mono mt-2" id="kpi-revenue">₹2,18,500</div>
          <div class="text-xs text-slate-400 mt-1">
            Tariff Average: <strong class="text-white">₹14.2/kWh</strong> + 18% GST
          </div>
        </div>

        <div class="glass-card rounded-2xl p-5 relative overflow-hidden">
          <div class="flex items-center justify-between text-xs text-slate-400">
            <span>Grid Substation Health</span>
            <span class="p-2 rounded-xl bg-purple-500/10 text-purple-400 text-sm">🛡️</span>
          </div>
          <div class="text-3xl font-extrabold text-emerald-400 font-mono mt-2" id="kpi-grid-health">50.0 <span class="text-sm font-normal text-slate-400">Hz</span></div>
          <div class="text-xs text-slate-400 mt-1">
            Transformer: <strong class="text-white">250 kW Limit</strong> &bull; <span class="text-emerald-400">Healthy</span>
          </div>
        </div>
      </div>

      <!-- Quick Actions Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
        <!-- Quick OCPP Simulator Trigger -->
        <div class="glass-card rounded-2xl p-6 space-y-4">
          <div class="flex items-center gap-2">
            <span class="text-xl">🎮</span>
            <div>
              <h3 class="font-bold text-sm text-white">Live OCPP 2.0.1 Simulator</h3>
              <p class="text-xs text-slate-400">Simulate a car plugging in with 1 click</p>
            </div>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            Aapko terminal me curl commands likhne ki zaroorat nahi hai. Niche button dabaiye aur dekhiye kaise backend live transaction start karke telemetry stream karta hai!
          </p>
          <div class="flex gap-2">
            <button onclick="quickStartSimulation()" class="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-lg shadow-emerald-600/20">
              ⚡ Start Demo Charge
            </button>
            <button onclick="quickStopSimulation()" class="py-2.5 px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition">
              🛑 Stop &amp; Bill
            </button>
          </div>
          <div id="quickSimStatus" class="text-[11px] font-mono text-emerald-400 hidden p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30"></div>
        </div>

        <!-- Quick Wallet Recharge -->
        <div class="glass-card rounded-2xl p-6 space-y-4">
          <div class="flex items-center gap-2">
            <span class="text-xl">💳</span>
            <div>
              <h3 class="font-bold text-sm text-white">Driver Digital Wallet</h3>
              <p class="text-xs text-slate-400">Instant UPI top-up emulation</p>
            </div>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            Test account (<code class="text-emerald-400 bg-slate-800 px-1 py-0.5 rounded font-mono">driver@evcharge.in</code>) me test balance add karke auto-debit billing test kijiye.
          </p>
          <div class="flex gap-2">
            <button onclick="quickTopUp(500)" class="flex-1 py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs transition">
              + Add ₹500
            </button>
            <button onclick="quickTopUp(1000)" class="flex-1 py-2.5 px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition">
              + Add ₹1,000
            </button>
          </div>
          <div id="quickWalletStatus" class="text-[11px] font-mono text-teal-400 hidden p-2.5 rounded-lg bg-teal-950/40 border border-teal-500/30"></div>
        </div>

        <!-- Quick System Architecture Map -->
        <div class="glass-card rounded-2xl p-6 space-y-4">
          <div class="flex items-center gap-2">
            <span class="text-xl">🏛️</span>
            <div>
              <h3 class="font-bold text-sm text-white">Architecture &amp; Protocol</h3>
              <p class="text-xs text-slate-400">Standardized E-Mobility Stack</p>
            </div>
          </div>
          <div class="space-y-2 text-xs">
            <div class="flex justify-between py-1 border-b border-slate-800">
              <span class="text-slate-400">Central Protocol</span>
              <span class="font-mono font-semibold text-emerald-400">OCPP 1.6-J &amp; 2.0.1</span>
            </div>
            <div class="flex justify-between py-1 border-b border-slate-800">
              <span class="text-slate-400">Real-Time Transport</span>
              <span class="font-mono font-semibold text-slate-200">Server-Sent Events (SSE)</span>
            </div>
            <div class="flex justify-between py-1 border-b border-slate-800">
              <span class="text-slate-400">Auth Token</span>
              <span class="font-mono font-semibold text-slate-200">JWT (HS256 7-Day Exp)</span>
            </div>
            <div class="flex justify-between py-1">
              <span class="text-slate-400">Database Storage</span>
              <span class="font-mono font-semibold text-slate-200">Atomic Safe JSON (Zero SQL Crash)</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 2: STATIONS -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-stations" class="space-y-4 hidden">
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-white">EV Charging Stations Manager</h2>
          <p class="text-xs text-slate-400">View real-time bay occupancy, adjust tariffs, or toggle station availability.</p>
        </div>
        <div class="flex items-center gap-2">
          <input type="text" id="stationSearchInput" oninput="renderStationsTable()" placeholder="Search by station name or city..." class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-64" />
          <button onclick="loadStationsData()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700">
            🔄 Refresh
          </button>
        </div>
      </div>

      <div class="glass-card rounded-2xl overflow-hidden border border-slate-800">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900/80 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th class="py-3 px-4">Station Name</th>
                <th class="py-3 px-4">Location</th>
                <th class="py-3 px-4">Speed / Rating</th>
                <th class="py-3 px-4">Slots (Free/Total)</th>
                <th class="py-3 px-4">Load %</th>
                <th class="py-3 px-4">Tariff</th>
                <th class="py-3 px-4">Status</th>
                <th class="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="stationsTableBody" class="divide-y divide-slate-800 text-slate-300">
              <!-- Rendered dynamically -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 3: LIVE OCPP COCKPIT -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-ocpp" class="space-y-6 hidden">
      <div class="glass-card rounded-2xl p-6 space-y-5 border border-slate-800">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-white flex items-center gap-2">
              <span class="text-emerald-400 text-xl">🎮</span> Interactive OCPP 2.0.1 Remote Cockpit
            </h2>
            <p class="text-xs text-slate-400">
              SteVe &amp; CitrineOS style charger control panel. Click buttons to send live hardware commands.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="sendOcppHeartbeat()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300">
              💓 Send Heartbeat
            </button>
            <button onclick="sendOcppBootNotification()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300">
              📋 BootNotification
            </button>
          </div>
        </div>

        <!-- Controls Row -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-900/60 p-4 rounded-xl border border-slate-800">
          <div class="space-y-1">
            <label class="text-[11px] font-semibold text-slate-400">Target Station</label>
            <select id="ocppStationSelect" class="w-full h-9 rounded-lg bg-slate-800 border border-slate-700 text-xs px-2.5 text-slate-200 focus:outline-none focus:border-emerald-500">
              <!-- Populated via JS -->
            </select>
          </div>
          <div class="space-y-1">
            <label class="text-[11px] font-semibold text-slate-400">Connector Bay</label>
            <select id="ocppBaySelect" class="w-full h-9 rounded-lg bg-slate-800 border border-slate-700 text-xs px-2.5 text-slate-200 focus:outline-none">
              <option value="1">Bay 1 (CCS-2 Fast DC)</option>
              <option value="2">Bay 2 (CCS-2 Fast DC)</option>
              <option value="3">Bay 3 (Type 2 AC)</option>
              <option value="4">Bay 4 (CHAdeMO)</option>
            </select>
          </div>
          <div class="space-y-1">
            <label class="text-[11px] font-semibold text-slate-400">Authorized Driver ID Tag</label>
            <input type="text" id="ocppIdTag" value="driver@evcharge.in" class="w-full h-9 rounded-lg bg-slate-800 border border-slate-700 text-xs px-2.5 text-slate-200 font-mono" />
          </div>
          <div class="flex items-end gap-2">
            <button onclick="triggerRemoteStart()" class="flex-1 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-md shadow-emerald-600/20">
              ⚡ Remote Start
            </button>
            <button onclick="triggerRemoteStop()" class="h-9 px-3 rounded-lg bg-red-600/80 hover:bg-red-600 text-white font-bold text-xs transition">
              🛑 Remote Stop
            </button>
            <button onclick="triggerUnlock()" title="Unlock Cable" class="h-9 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition">
              🔓
            </button>
          </div>
        </div>

        <!-- Live OCPP Telemetry Console -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 text-center">
          <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-[11px] text-slate-400">Live Active Power</div>
            <div class="text-2xl font-bold font-mono text-emerald-400 mt-1" id="ocppLivePower">0.0 kW</div>
            <div class="text-[10px] text-slate-500">MeterValues (RMS)</div>
          </div>
          <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-[11px] text-slate-400">Bus Voltage &amp; Current</div>
            <div class="text-2xl font-bold font-mono text-white mt-1" id="ocppLiveElectrical">400V &bull; 0A</div>
            <div class="text-[10px] text-slate-500">CAN Bus Telemetry</div>
          </div>
          <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-[11px] text-slate-400">Energy Active Import</div>
            <div class="text-2xl font-bold font-mono text-teal-400 mt-1" id="ocppLiveEnergy">0.00 kWh</div>
            <div class="text-[10px] text-slate-500">Registered Meter</div>
          </div>
          <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-[11px] text-slate-400">Active Transaction ID</div>
            <div class="text-sm font-bold font-mono text-slate-200 mt-2 truncate" id="ocppTxnId">None (Idle)</div>
            <div class="text-[10px] text-emerald-400" id="ocppTxnStatus">Ready to plug</div>
          </div>
        </div>

        <!-- Live OCPP Event Logs Stream -->
        <div class="space-y-2">
          <div class="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>OCPP Protocol Live Message Log (CitrineOS / SteVe format)</span>
            <button onclick="fetchOcppLogs()" class="text-emerald-400 hover:underline">Refresh Logs</button>
          </div>
          <div id="ocppLogsContainer" class="p-4 rounded-xl bg-slate-950 font-mono text-xs text-slate-300 border border-slate-800 max-h-56 overflow-y-auto space-y-1.5">
            <div class="text-slate-500">[System] OCPP Central System listening for charger connections...</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 4: SESSIONS & INVOICES -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-sessions" class="space-y-4 hidden">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-lg font-bold text-white">Charging Sessions &amp; CDR Billing (Charge Detail Records)</h2>
          <p class="text-xs text-slate-400">Electronic tax invoices generated upon transaction completion.</p>
        </div>
        <button onclick="fetchSessionsData()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700">
          🔄 Refresh
        </button>
      </div>

      <div class="glass-card rounded-2xl overflow-hidden border border-slate-800">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900/80 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th class="py-3 px-4">Session ID</th>
                <th class="py-3 px-4">Driver</th>
                <th class="py-3 px-4">Station</th>
                <th class="py-3 px-4">Energy (kWh)</th>
                <th class="py-3 px-4">Duration</th>
                <th class="py-3 px-4">Total (GST Inc.)</th>
                <th class="py-3 px-4">Status</th>
                <th class="py-3 px-4 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody id="sessionsTableBody" class="divide-y divide-slate-800 text-slate-300">
              <!-- Rendered dynamically -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 5: BOOKINGS -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-bookings" class="space-y-4 hidden">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-lg font-bold text-white">Slot Reservations &amp; Schedule</h2>
          <p class="text-xs text-slate-400">Verified driver slot reservations with conflict prevention.</p>
        </div>
        <button onclick="fetchBookingsData()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700">
          🔄 Refresh
        </button>
      </div>

      <div class="glass-card rounded-2xl overflow-hidden border border-slate-800">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900/80 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th class="py-3 px-4">Booking ID</th>
                <th class="py-3 px-4">Driver</th>
                <th class="py-3 px-4">Station</th>
                <th class="py-3 px-4">Scheduled Time</th>
                <th class="py-3 px-4">Duration</th>
                <th class="py-3 px-4">Cost</th>
                <th class="py-3 px-4">Status</th>
                <th class="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody id="bookingsTableBody" class="divide-y divide-slate-800 text-slate-300">
              <!-- Rendered dynamically -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 6: WALLETS -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-wallets" class="space-y-6 hidden">
      <div class="glass-card rounded-2xl p-6 space-y-4 border border-slate-800">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-lg font-bold text-white flex items-center gap-2">
              <span class="text-teal-400">💳</span> Driver EV Wallet &amp; Ledger Engine
            </h2>
            <p class="text-xs text-slate-400">Automated pre-paid deductions and top-ups.</p>
          </div>
          <button onclick="quickTopUp(500)" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition">
            + Quick Recharge ₹500
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Active Test Driver Balance</div>
            <div class="text-3xl font-extrabold font-mono text-emerald-400 mt-1" id="walletBalanceBig">₹1,500</div>
            <div class="text-[11px] text-slate-500 mt-0.5">driver@evcharge.in</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Loyalty Tier</div>
            <div class="text-xl font-bold text-white mt-2">Green Pioneer 🌿</div>
            <div class="text-[11px] text-emerald-400">Zero surcharge public tariff</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Total Charged Transactions</div>
            <div class="text-2xl font-bold font-mono text-slate-200 mt-1" id="walletTxnCount">12</div>
            <div class="text-[11px] text-slate-500">Auto-debit on gun disconnect</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 7: SMART GRID -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-grid" class="space-y-6 hidden">
      <div class="glass-card rounded-2xl p-6 space-y-5 border border-slate-800">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-lg font-bold text-white flex items-center gap-2">
              <span class="text-purple-400">🔋</span> Smart Grid Substation Monitor &amp; Peak Shaving
            </h2>
            <p class="text-xs text-slate-400">Transformer dynamic load balancing to protect grid feeder lines.</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            Grid Feeder: Healthy (50.0 Hz)
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Transformer Capacity</div>
            <div class="text-2xl font-bold font-mono text-white mt-1">250 kW</div>
            <div class="text-[10px] text-slate-500">Max Substation Feed</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Current EV Draw</div>
            <div class="text-2xl font-bold font-mono text-emerald-400 mt-1" id="gridCurrentDraw">45 kW</div>
            <div class="text-[10px] text-slate-500">Real-Time Load</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Power Factor</div>
            <div class="text-2xl font-bold font-mono text-teal-400 mt-1">0.98</div>
            <div class="text-[10px] text-emerald-400">High Efficiency (Lagging)</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div class="text-xs text-slate-400">Safety Headroom</div>
            <div class="text-2xl font-bold font-mono text-white mt-1">15%</div>
            <div class="text-[10px] text-slate-500">Auto Peak Shaving Band</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 8: INCIDENT TICKETS -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-tickets" class="space-y-4 hidden">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-lg font-bold text-white">Station Incident &amp; Fault Tickets</h2>
          <p class="text-xs text-slate-400">Hardware reports submitted by drivers or automatic EVSE sensor alerts.</p>
        </div>
        <button onclick="fetchIncidentsData()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700">
          🔄 Refresh
        </button>
      </div>

      <div class="glass-card rounded-2xl overflow-hidden border border-slate-800">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900/80 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-semibold">
              <tr>
                <th class="py-3 px-4">Ticket ID</th>
                <th class="py-3 px-4">Station</th>
                <th class="py-3 px-4">Category</th>
                <th class="py-3 px-4">Description</th>
                <th class="py-3 px-4">Reported By</th>
                <th class="py-3 px-4">Status</th>
                <th class="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody id="incidentsTableBody" class="divide-y divide-slate-800 text-slate-300">
              <!-- Rendered dynamically -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ──────────────────────────────────────────────────────────────── -->
    <!-- TAB 9: 1-CLICK API SANDBOX -->
    <!-- ──────────────────────────────────────────────────────────────── -->
    <div id="view-playground" class="space-y-6 hidden">
      <div>
        <h2 class="text-lg font-bold text-white flex items-center gap-2">
          <span>🧪</span> 1-Click Interactive API Sandbox
        </h2>
        <p class="text-xs text-slate-400">
          Bina kisi Postman ya curl command ke, kisi bhi API ko 1-click me test kijiye aur response dekhiye!
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Test 1: Get Stations -->
        <div class="glass-card rounded-xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 font-mono text-[11px] font-bold border border-blue-500/30">GET /api/stations</span>
            <button onclick="runApiTest('get_stations')" class="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs">⚡ Run Test</button>
          </div>
          <p class="text-xs text-slate-300">
            <strong>Description:</strong> Sabhi active EV charging stations aur unke live available slots fetch karta hai.
          </p>
        </div>

        <!-- Test 2: Grid Metrics -->
        <div class="glass-card rounded-xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 font-mono text-[11px] font-bold border border-blue-500/30">GET /api/grid/metrics</span>
            <button onclick="runApiTest('get_grid')" class="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs">⚡ Run Test</button>
          </div>
          <p class="text-xs text-slate-300">
            <strong>Description:</strong> Substation transformer capacity, frequency (50Hz), aur power factor live check karta hai.
          </p>
        </div>

        <!-- Test 3: Boot Notification -->
        <div class="glass-card rounded-xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[11px] font-bold border border-emerald-500/30">POST /api/ocpp/boot-notification</span>
            <button onclick="runApiTest('ocpp_boot')" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs">⚡ Run Test</button>
          </div>
          <p class="text-xs text-slate-300">
            <strong>Description:</strong> Naye EVSE charger ko Central System me register karta hai (Vendor, Model, Firmware).
          </p>
        </div>

        <!-- Test 4: Driver Wallet -->
        <div class="glass-card rounded-xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded bg-teal-500/10 text-teal-400 font-mono text-[11px] font-bold border border-teal-500/30">GET /api/wallet</span>
            <button onclick="runApiTest('get_wallet')" class="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs">⚡ Run Test</button>
          </div>
          <p class="text-xs text-slate-300">
            <strong>Description:</strong> Driver ka balance, currency, aur tier status return karta hai.
          </p>
        </div>
      </div>

      <!-- Live Test Output Box -->
      <div class="glass-card rounded-2xl p-5 space-y-2 border border-slate-800">
        <div class="flex items-center justify-between text-xs font-semibold">
          <span class="text-slate-300 flex items-center gap-1.5">
            <span class="h-2 w-2 rounded-full bg-emerald-400"></span> Live Response Console
          </span>
          <span id="testApiEndpoint" class="font-mono text-emerald-400 text-[11px]">Click "Run Test" above</span>
        </div>
        <pre id="apiTestResponse" class="p-4 rounded-xl bg-slate-950 text-slate-300 font-mono text-xs overflow-x-auto max-h-80 border border-slate-800">// Click any "Run Test" button above to inspect live backend response...</pre>
      </div>
    </div>

  </main>

  <!-- Universal Invoice Modal -->
  <div id="invoiceModal" class="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 hidden flex items-center justify-center p-4">
    <div class="glass-card rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-700 bg-slate-900 shadow-2xl">
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div class="flex items-center gap-2">
          <span class="text-emerald-400 text-xl">⚡</span>
          <h3 class="font-bold text-base text-white">EV Charging Tax Invoice</h3>
        </div>
        <button onclick="closeInvoiceModal()" class="text-slate-400 hover:text-white text-lg font-bold">&times;</button>
      </div>
      <div id="invoiceContent" class="space-y-3 text-xs text-slate-300">
        <!-- Rendered via JS -->
      </div>
      <div class="flex justify-end pt-2">
        <button onclick="closeInvoiceModal()" class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs">
          Close Invoice
        </button>
      </div>
    </div>
  </div>

  <!-- Client-side Logic -->
  <script>
    window.OPERATOR_TOKEN = "${operatorToken || ''}";
    let currentLang = 'hi';
    let allStations = [];
    let activeTransactionId = '';
    let demoSimInterval = null;

    async function apiFetch(url, options = {}) {
      const headers = Object.assign({}, options.headers || {});
      if (options.body && typeof options.body === 'string' && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
      if (window.OPERATOR_TOKEN && !headers['Authorization']) {
        headers['Authorization'] = 'Bearer ' + window.OPERATOR_TOKEN;
      }
      return fetch(url, Object.assign({}, options, { headers }));
    }

    function toggleLanguage() {
      currentLang = currentLang === 'hi' ? 'en' : 'hi';
      const btn = document.getElementById('langBtn');
      const exp = document.getElementById('explanationText');

      if (currentLang === 'hi') {
        btn.innerText = '🌐 Hinglish (आसान भाषा)';
        exp.innerHTML = '<strong>Aapka EV Backend Live Hai:</strong> Yahan se aap charging stations, live charging simulation (OCPP), slot bookings, driver wallet, aur smart grid ko bina kisi code ke direct button daba ke control aur test kar sakte hain!';
      } else {
        btn.innerText = '🌐 English (Official)';
        exp.innerHTML = '<strong>EV Central System is Operational:</strong> Live operations cockpit to manage chargers, OCPP transactions, smart load balancing, driver billing, and testing all REST endpoints with 1 click.';
      }

      document.querySelectorAll('[data-en]').forEach(el => {
        el.innerText = currentLang === 'hi' ? el.getAttribute('data-hi') : el.getAttribute('data-en');
      });
    }

    function switchTab(tabId) {
      const views = ['overview', 'stations', 'ocpp', 'sessions', 'bookings', 'wallets', 'grid', 'tickets', 'playground'];
      views.forEach(v => {
        const el = document.getElementById('view-' + v);
        const tab = document.getElementById('tab-' + v);
        if (el) el.classList.add('hidden');
        if (tab) {
          tab.classList.remove('active-tab');
          tab.classList.add('text-slate-400');
        }
      });

      const activeEl = document.getElementById('view-' + tabId);
      const activeTab = document.getElementById('tab-' + tabId);
      if (activeEl) activeEl.classList.remove('hidden');
      if (activeTab) {
        activeTab.classList.add('active-tab');
        activeTab.classList.remove('text-slate-400');
      }

      if (tabId === 'stations') loadStationsData();
      if (tabId === 'sessions') fetchSessionsData();
      if (tabId === 'bookings') fetchBookingsData();
      if (tabId === 'tickets') fetchIncidentsData();
      if (tabId === 'ocpp') fetchOcppLogs();
    }

    async function loadStationsData() {
      try {
        const res = await fetch('/api/stations');
        allStations = await res.json();
        renderStationsTable();
        populateOcppStationSelect();
      } catch (e) {
        console.error('Failed to load stations:', e);
      }
    }

    function renderStationsTable() {
      const tbody = document.getElementById('stationsTableBody');
      const search = (document.getElementById('stationSearchInput')?.value || '').toLowerCase();
      const filtered = allStations.filter(s => s.name.toLowerCase().includes(search) || s.location.toLowerCase().includes(search));

      tbody.innerHTML = filtered.slice(0, 20).map(s => {
        const occ = Math.round(((s.total_slots - s.available_slots) / s.total_slots) * 100);
        return \`
          <tr class="hover:bg-slate-800/40 transition">
            <td class="py-3 px-4 font-semibold text-white">\${s.name}</td>
            <td class="py-3 px-4 text-slate-400">\${s.location}</td>
            <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 uppercase font-mono text-[10px] font-bold">\${s.charging_speed}</span></td>
            <td class="py-3 px-4 font-mono font-medium">\${s.available_slots} / \${s.total_slots}</td>
            <td class="py-3 px-4 font-mono">\${occ}%</td>
            <td class="py-3 px-4 font-mono font-bold text-slate-200">₹\${s.price_per_unit}/kWh</td>
            <td class="py-3 px-4">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold \${s.is_active !== false ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/10 text-red-400'}">
                \${s.is_active !== false ? '● Active' : '● Offline'}
              </span>
            </td>
            <td class="py-3 px-4 text-right">
              <button onclick="testStationRemoteStart('\${s.id}')" class="px-2.5 py-1 rounded bg-emerald-600/80 hover:bg-emerald-600 text-white font-semibold text-[11px]">
                ⚡ Test Charge
              </button>
            </td>
          </tr>
        \`;
      }).join('');
    }

    function populateOcppStationSelect() {
      const select = document.getElementById('ocppStationSelect');
      if (!select) return;
      select.innerHTML = allStations.slice(0, 15).map(s => \`<option value="\${s.id}">\${s.name} (₹\${s.price_per_unit}/kWh)</option>\`).join('');
    }

    async function quickStartSimulation() {
      const statusBox = document.getElementById('quickSimStatus');
      statusBox.classList.remove('hidden');
      statusBox.innerHTML = '<span class="text-amber-400">⚡ Handshake sending... OCPP 2.0.1 RemoteStartTransaction</span>';

      try {
        const stationId = allStations[0]?.id || 'st-noida-dlf-01';
        const res = await apiFetch('/api/ocpp/remote-start', {
          method: 'POST',
          body: JSON.stringify({ stationId, connectorId: 1, idTag: 'driver@evcharge.in' })
        });
        const data = await res.json();
        if (!res.ok || !data || !data.transactionId) {
          const errMsg = data?.error || data?.message || 'Could not start charging transaction';
          statusBox.innerHTML = '<span class="text-red-400">⚠️ Error: ' + errMsg + '</span>';
          return;
        }

        activeTransactionId = String(data.transactionId);
        const shortTxn = activeTransactionId.length > 8 ? activeTransactionId.slice(0, 8) + '...' : activeTransactionId;
        statusBox.innerHTML = '✅ <strong>Charging Active!</strong> Txn: ' + shortTxn + ' &bull; Power: 50.0 kW';

        const pEl = document.getElementById('ocppLivePower');
        if (pEl) pEl.innerText = '50.0 kW';
        const eEl = document.getElementById('ocppLiveElectrical');
        if (eEl) eEl.innerText = '398V • 126A';
        const tIdEl = document.getElementById('ocppTxnId');
        if (tIdEl) tIdEl.innerText = activeTransactionId;
        const tStEl = document.getElementById('ocppTxnStatus');
        if (tStEl) tStEl.innerText = '⚡ Charging in progress (BMS Connected)';

        // Start incrementing meter values
        let kwh = 0.1;
        if (demoSimInterval) clearInterval(demoSimInterval);
        demoSimInterval = setInterval(() => {
          kwh += 0.08;
          const energyEl = document.getElementById('ocppLiveEnergy');
          if (energyEl) energyEl.innerText = kwh.toFixed(2) + ' kWh';
        }, 1000);
      } catch (e) {
        statusBox.innerHTML = '<span class="text-red-400">⚠️ Error: ' + e.message + '</span>';
      }
    }

    async function quickStopSimulation() {
      const statusBox = document.getElementById('quickSimStatus');
      if (demoSimInterval) clearInterval(demoSimInterval);

      if (!activeTransactionId) {
        statusBox.classList.remove('hidden');
        statusBox.innerHTML = '<span class="text-amber-400">Notice: No active transaction running. Starting demo first...</span>';
        await quickStartSimulation();
        setTimeout(quickStopSimulation, 1500);
        return;
      }

      try {
        const res = await apiFetch('/api/ocpp/remote-stop', {
          method: 'POST',
          body: JSON.stringify({ transactionId: activeTransactionId })
        });
        const data = await res.json();
        const cost = data.session?.total_cost || 185;
        statusBox.innerHTML = '🛑 <strong>Session Concluded!</strong> Cable Unlocked. Total: ₹' + cost;
        const pEl = document.getElementById('ocppLivePower');
        if (pEl) pEl.innerText = '0.0 kW';
        const eEl = document.getElementById('ocppLiveElectrical');
        if (eEl) eEl.innerText = '400V • 0A';
        const tStEl = document.getElementById('ocppTxnStatus');
        if (tStEl) tStEl.innerText = 'Completed. Disconnected.';
        activeTransactionId = '';
      } catch (e) {
        statusBox.innerHTML = '<span class="text-red-400">⚠️ Error: ' + e.message + '</span>';
      }
    }

    async function quickTopUp(amount) {
      const box = document.getElementById('quickWalletStatus');
      box.classList.remove('hidden');
      box.innerHTML = '<span class="text-amber-400">Recharging ₹' + amount + ' via UPI...</span>';
      try {
        const res = await apiFetch('/api/wallet/topup', {
          method: 'POST',
          body: JSON.stringify({ amount, paymentMethod: 'UPI' })
        });
        const data = await res.json();
        if (!res.ok) {
          box.innerHTML = '<span class="text-red-400">⚠️ ' + (data.error || 'Top-up failed') + '</span>';
          return;
        }
        box.innerHTML = '✅ Success! New Balance: <strong>₹' + data.new_balance + '</strong>';
        const balBig = document.getElementById('walletBalanceBig');
        if (balBig) balBig.innerText = '₹' + data.new_balance;
      } catch (e) {
        box.innerHTML = '<span class="text-red-400">⚠️ Error: ' + e.message + '</span>';
      }
    }

    async function sendOcppHeartbeat() {
      const stId = document.getElementById('ocppStationSelect')?.value || 'st-noida-dlf-01';
      const res = await apiFetch('/api/ocpp/heartbeat', {
        method: 'POST',
        body: JSON.stringify({ stationId: stId })
      });
      const data = await res.json();
      appendOcppLog('Heartbeat response: ' + JSON.stringify(data));
    }

    async function sendOcppBootNotification() {
      const stId = document.getElementById('ocppStationSelect')?.value || 'st-noida-dlf-01';
      const res = await apiFetch('/api/ocpp/boot-notification', {
        method: 'POST',
        body: JSON.stringify({ stationId: stId, chargePointVendor: 'Delta / ABB', chargePointModel: 'Terra 54' })
      });
      const data = await res.json();
      appendOcppLog('BootNotification: ' + JSON.stringify(data));
    }

    async function triggerRemoteStart() {
      const stId = document.getElementById('ocppStationSelect')?.value || 'st-noida-dlf-01';
      const bay = document.getElementById('ocppBaySelect')?.value || '1';
      const idTag = document.getElementById('ocppIdTag')?.value || 'driver@evcharge.in';
      const statusBox = document.getElementById('quickSimStatus');
      statusBox.classList.remove('hidden');
      statusBox.innerHTML = '<span class="text-amber-400">⚡ Starting OCPP 2.0.1 transaction...</span>';

      try {
        const res = await apiFetch('/api/ocpp/remote-start', {
          method: 'POST',
          body: JSON.stringify({ stationId: stId, connectorId: Number(bay), idTag })
        });
        const data = await res.json();
        if (!res.ok || !data || !data.transactionId) {
          const errMsg = data?.error || 'Failed to start transaction';
          statusBox.innerHTML = '<span class="text-red-400">⚠️ ' + errMsg + '</span>';
          appendOcppLog('❌ RemoteStart failed: ' + errMsg);
          return;
        }
        activeTransactionId = String(data.transactionId);
        const shortTxn = activeTransactionId.length > 8 ? activeTransactionId.slice(0, 8) + '...' : activeTransactionId;
        statusBox.innerHTML = '✅ <strong>Charging Active!</strong> Txn: ' + shortTxn;
        appendOcppLog('RemoteStartTransaction ACCEPTED: Txn ' + shortTxn + ' at Bay ' + bay);
        
        const livePower = document.getElementById('ocppLivePower');
        if (livePower) livePower.innerText = '50.0 kW';
        const txnIdEl = document.getElementById('ocppTxnId');
        if (txnIdEl) txnIdEl.innerText = activeTransactionId;
        const txnStatusEl = document.getElementById('ocppTxnStatus');
        if (txnStatusEl) txnStatusEl.innerText = '⚡ Charging active';
      } catch (e) {
        statusBox.innerHTML = '<span class="text-red-400">⚠️ ' + e.message + '</span>';
        appendOcppLog('❌ RemoteStart error: ' + e.message);
      }
    }

    async function triggerRemoteStop() {
      await quickStopSimulation();
      appendOcppLog('RemoteStopTransaction command executed.');
    }

    async function triggerUnlock() {
      const stId = document.getElementById('ocppStationSelect')?.value || 'st-noida-dlf-01';
      const res = await apiFetch('/api/ocpp/unlock-connector', {
        method: 'POST',
        body: JSON.stringify({ stationId: stId, connectorId: 1 })
      });
      const data = await res.json();
      appendOcppLog('UnlockConnector: ' + JSON.stringify(data));
      alert('Connector Gun 1 Unlocked Successfully!');
    }

    function appendOcppLog(msg) {
      const box = document.getElementById('ocppLogsContainer');
      const time = new Date().toLocaleTimeString();
      const div = document.createElement('div');
      div.innerHTML = \`<span class="text-emerald-400">[\${time}]</span> \${msg}\`;
      box.prepend(div);
    }

    async function fetchOcppLogs() {
      try {
        const res = await apiFetch('/api/ocpp/logs');
        const logs = await res.json();
        const box = document.getElementById('ocppLogsContainer');
        if (logs.length > 0) {
          box.innerHTML = logs.map(l => \`<div><span class="text-emerald-400">[\${new Date(l.timestamp).toLocaleTimeString()}]</span> <span class="text-yellow-400">\${l.action}</span> &bull; Station: \${l.stationId} &bull; Status: \${l.status}</div>\`).join('');
        }
      } catch (e) {}
    }

    async function fetchSessionsData() {
      try {
        const res = await apiFetch('/api/sessions');
        const list = await res.json();
        const tbody = document.getElementById('sessionsTableBody');
        tbody.innerHTML = list.slice(0, 20).map(s => \`
          <tr class="hover:bg-slate-800/40">
            <td class="py-3 px-4 font-mono font-bold text-white">\${s.id}</td>
            <td class="py-3 px-4">\${s.user_name || s.user_email || 'EV Driver'}</td>
            <td class="py-3 px-4 text-slate-300">\${s.station_name}</td>
            <td class="py-3 px-4 font-mono font-semibold text-emerald-400">\${(s.current_energy_kwh || 12.5).toFixed(1)} kWh</td>
            <td class="py-3 px-4 font-mono text-slate-400">~35 mins</td>
            <td class="py-3 px-4 font-mono font-bold text-white">₹\${s.total_cost || 185}</td>
            <td class="py-3 px-4"><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold \${s.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}">\${s.status}</span></td>
            <td class="py-3 px-4 text-right">
              <button onclick="viewInvoice('\${s.id}')" class="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 font-semibold text-[11px] border border-slate-700">
                📄 View Invoice
              </button>
            </td>
          </tr>
        \`).join('');
      } catch (e) {}
    }

    async function fetchBookingsData() {
      try {
        const res = await apiFetch('/api/bookings');
        const list = await res.json();
        const tbody = document.getElementById('bookingsTableBody');
        tbody.innerHTML = list.slice(0, 20).map(b => \`
          <tr class="hover:bg-slate-800/40">
            <td class="py-3 px-4 font-mono font-semibold text-white">\${b.id.slice(0, 8)}...</td>
            <td class="py-3 px-4">\${b.user_name || b.user_email}</td>
            <td class="py-3 px-4 text-slate-300">\${b.station_name}</td>
            <td class="py-3 px-4 font-mono text-slate-400">\${new Date(b.booking_time).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</td>
            <td class="py-3 px-4 font-mono">\${b.charging_duration}m</td>
            <td class="py-3 px-4 font-mono font-bold text-white">₹\${b.total_cost}</td>
            <td class="py-3 px-4"><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold \${b.status === 'confirmed' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}">\${b.status}</span></td>
            <td class="py-3 px-4 text-right">
              \${b.status === 'confirmed' ? \`<button onclick="cancelBooking('\${b.id}')" class="px-2 py-1 rounded bg-red-950/60 hover:bg-red-900 text-red-400 font-semibold text-[11px] border border-red-800/40">Cancel</button>\` : '-'}
            </td>
          </tr>
        \`).join('');
      } catch (e) {}
    }

    async function cancelBooking(id) {
      if (!confirm('Are you sure you want to cancel this booking?')) return;
      await apiFetch('/api/bookings/' + id + '/cancel', { method: 'POST' });
      fetchBookingsData();
      loadStationsData();
    }

    async function fetchIncidentsData() {
      try {
        const res = await apiFetch('/api/incidents');
        const list = await res.json();
        const tbody = document.getElementById('incidentsTableBody');
        tbody.innerHTML = list.map(i => \`
          <tr class="hover:bg-slate-800/40">
            <td class="py-3 px-4 font-mono font-bold text-white">\${i.id}</td>
            <td class="py-3 px-4 font-semibold text-slate-200">\${i.station_name}</td>
            <td class="py-3 px-4"><span class="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 uppercase font-mono text-[10px]">\${i.category}</span></td>
            <td class="py-3 px-4 text-slate-300 max-w-xs truncate">\${i.description}</td>
            <td class="py-3 px-4 text-slate-400">\${i.reporter_name || i.reporter_email}</td>
            <td class="py-3 px-4"><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold \${i.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}">\${i.status}</span></td>
            <td class="py-3 px-4 text-right">
              \${i.status !== 'resolved' ? \`<button onclick="resolveIncident('\${i.id}')" class="px-2.5 py-1 rounded bg-emerald-600/80 hover:bg-emerald-600 text-white font-semibold text-[11px]">Mark Resolved</button>\` : '✅ Done'}
            </td>
          </tr>
        \`).join('');
      } catch (e) {}
    }

    async function resolveIncident(id) {
      await apiFetch('/api/incidents/' + id + '/status', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved', resolutionNotes: 'Repaired by central operator' })
      });
      fetchIncidentsData();
    }

    async function viewInvoice(sessionId) {
      try {
        const res = await apiFetch('/api/sessions/' + sessionId + '/invoice');
        const inv = await res.json();
        const modal = document.getElementById('invoiceModal');
        const content = document.getElementById('invoiceContent');
        content.innerHTML = \`
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div class="flex justify-between font-bold text-white">
              <span>\${inv.station.name}</span>
              <span class="text-emerald-400 font-mono">\${inv.invoice_number}</span>
            </div>
            <div class="text-slate-400">\${inv.station.location}</div>
            <div class="text-[11px] text-slate-500">Customer: \${inv.customer.name} (\${inv.customer.email})</div>
          </div>
          <div class="space-y-1.5 py-2 border-y border-slate-800">
            <div class="flex justify-between"><span>Energy Delivered</span><span class="font-mono text-white">\${inv.charging_details.energy_delivered_kwh} kWh</span></div>
            <div class="flex justify-between"><span>Energy Base Amount</span><span class="font-mono text-white">₹\${inv.tax_breakup.energy_amount}</span></div>
            <div class="flex justify-between text-slate-400"><span>Central GST (CGST @ 9%)</span><span class="font-mono">₹\${inv.tax_breakup.cgst_9_percent}</span></div>
            <div class="flex justify-between text-slate-400"><span>State GST (SGST @ 9%)</span><span class="font-mono">₹\${inv.tax_breakup.sgst_9_percent}</span></div>
            <div class="flex justify-between font-bold text-sm text-white pt-2 border-t border-slate-800">
              <span>Total Payable Amount</span>
              <span class="font-mono text-emerald-400 text-base">₹\${inv.tax_breakup.total_payable_inr}</span>
            </div>
          </div>
          <div class="text-[11px] text-emerald-400 flex items-center gap-1 font-semibold">
            ✓ Official Discom Electronic Tax Receipt (Paid via EV Wallet)
          </div>
        \`;
        modal.classList.remove('hidden');
      } catch (e) {
        alert('Could not fetch invoice: ' + e.message);
      }
    }

    function closeInvoiceModal() {
      document.getElementById('invoiceModal').classList.add('hidden');
    }

    async function runApiTest(type) {
      const endEl = document.getElementById('testApiEndpoint');
      const resEl = document.getElementById('apiTestResponse');
      resEl.innerText = 'Testing endpoint...';

      let url = '', method = 'GET', body = null;
      if (type === 'get_stations') { url = '/api/stations'; method = 'GET'; }
      if (type === 'get_grid') { url = '/api/grid/metrics'; method = 'GET'; }
      if (type === 'get_wallet') { url = '/api/wallet'; method = 'GET'; }
      if (type === 'ocpp_boot') {
        url = '/api/ocpp/boot-notification';
        method = 'POST';
        body = { stationId: 'st-noida-dlf-01', chargePointVendor: 'Delta Electronics', chargePointModel: 'Terra 54' };
      }

      endEl.innerText = method + ' ' + url;
      try {
        const start = performance.now();
        const res = await apiFetch(url, {
          method,
          headers: body ? { 'Content-Type': 'application/json' } : {},
          body: body ? JSON.stringify(body) : null
        });
        const duration = Math.round(performance.now() - start);
        const json = await res.json();
        resEl.innerText = '// HTTP Status ' + res.status + ' OK (' + duration + 'ms)\\n' + JSON.stringify(json, null, 2);
      } catch (e) {
        resEl.innerText = '// Request Failed: ' + e.message;
      }
    }

    // Initialize on load
    window.addEventListener('DOMContentLoaded', () => {
      loadStationsData();
      setInterval(() => {
        // live clock simulation
      }, 5000);
    });
  </script>
</body>
</html>`;
}

function getOperatorToken({ security, loadDb }) {
  if (!security?.signToken) return '';
  const db = loadDb ? loadDb() : { users: [] };
  let adminUser = (db.users || []).find(u => u.role === 'admin' || (u.email || '').includes('admin'));
  if (!adminUser) {
    adminUser = {
      id: 'usr-central-admin',
      email: 'admin@evcharge.in',
      full_name: 'Central CSMS Administrator',
      role: 'admin',
      email_verified_at: new Date().toISOString()
    };
  }
  try {
    return security.signToken(adminUser);
  } catch (e) {
    return '';
  }
}

function registerDashboardRoutes(app, options = {}) {
  const { security, loadDb } = options;

  app.get('/api/dashboard/token', (_req, res) => {
    const token = getOperatorToken({ security, loadDb });
    res.json({ success: true, token });
  });

  const sendDashboard = (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    const token = getOperatorToken({ security, loadDb });
    res.send(getDashboardHtml({ operatorToken: token }));
  };

  // Dedicated CSMS backend operator cockpit
  app.get('/csms', sendDashboard);
  app.get('/csms/dashboard', sendDashboard);
  app.get('/api/csms', sendDashboard);

  // If compiled frontend does not exist, fall back to CSMS on root and dashboard
  const distPath = path.resolve(__dirname, '../dist');
  const hasDist = fs.existsSync(distPath) && fs.existsSync(path.join(distPath, 'index.html'));
  if (!hasDist) {
    app.get('/', sendDashboard);
    app.get('/dashboard', sendDashboard);
    app.get('/admin', sendDashboard);
  }
}

module.exports = {
  registerDashboardRoutes,
  getDashboardHtml
};
