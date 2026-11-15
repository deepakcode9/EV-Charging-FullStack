const fs = require('fs');
const path = require('path');

const noidaStations = [
  // Noida City Hubs
  {
    id: 'st-noida-dlf-01',
    name: 'Tata Power EZ Charge - DLF Mall of India',
    location: 'Sector 18, Noida',
    latitude: 28.5678,
    longitude: 77.3210,
    total_slots: 8,
    available_slots: 5,
    charging_speed: 'ultra',
    current_load: 38,
    price_per_unit: 15,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-gip-02',
    name: 'ChargeZone Fast DC Hub - The Great India Place (GIP)',
    location: 'Sector 38A, Noida',
    latitude: 28.5672,
    longitude: 77.3259,
    total_slots: 6,
    available_slots: 3,
    charging_speed: 'superfast',
    current_load: 50,
    price_per_unit: 14,
    waiting_time: 8,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-logix-03',
    name: 'Jio-bp pulse - Logix City Centre Mall',
    location: 'Sector 32, Noida',
    latitude: 28.5746,
    longitude: 77.3533,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'superfast',
    current_load: 35,
    price_per_unit: 13,
    waiting_time: 4,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec62-04',
    name: 'Statiq Supercharging Station - Fortis Hospital',
    location: 'Sector 62, Noida',
    latitude: 28.6186,
    longitude: 77.3685,
    total_slots: 10,
    available_slots: 7,
    charging_speed: 'ultra',
    current_load: 30,
    price_per_unit: 16,
    waiting_time: 3,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec63-05',
    name: 'Magenta ChargeGrid - Electronic City Hub',
    location: 'Sector 63, Noida',
    latitude: 28.6288,
    longitude: 77.3789,
    total_slots: 8,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 50,
    price_per_unit: 12,
    waiting_time: 10,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-advant-06',
    name: 'Tata Power EZ Charge - Advant Navis Business Park',
    location: 'Sector 142, Noida Expressway',
    latitude: 28.5029,
    longitude: 77.4124,
    total_slots: 12,
    available_slots: 9,
    charging_speed: 'ultra',
    current_load: 25,
    price_per_unit: 17,
    waiting_time: 2,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-candor-07',
    name: 'Fortum Charge & Drive - Candor TechSpace',
    location: 'Sector 135, Noida Expressway',
    latitude: 28.5074,
    longitude: 77.4042,
    total_slots: 8,
    available_slots: 5,
    charging_speed: 'superfast',
    current_load: 40,
    price_per_unit: 15,
    waiting_time: 6,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-paras-08',
    name: 'Bolt.Earth & Statiq - Paras Tierea',
    location: 'Sector 137 Metro, Noida',
    latitude: 28.5137,
    longitude: 77.4041,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 35,
    price_per_unit: 12,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec50-09',
    name: 'Ather Grid & Statiq - Sector 50 Central Market',
    location: 'Sector 50, Noida',
    latitude: 28.5779,
    longitude: 77.3670,
    total_slots: 6,
    available_slots: 2,
    charging_speed: 'fast',
    current_load: 65,
    price_per_unit: 13,
    waiting_time: 12,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec18-metro-10',
    name: 'Kazam EV Fast Hub - Wave Silver Tower',
    location: 'Sector 18 Metro, Noida',
    latitude: 28.5702,
    longitude: 77.3245,
    total_slots: 4,
    available_slots: 3,
    charging_speed: 'fast',
    current_load: 25,
    price_per_unit: 11,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec76-11',
    name: 'ChargeZone EV Hub - Amrapali Silicon City',
    location: 'Sector 76, Noida',
    latitude: 28.5709,
    longitude: 77.3828,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 33,
    price_per_unit: 12,
    waiting_time: 7,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-jaypee-12',
    name: 'Tata Power EZ - Jaypee Hospital & Wish Town',
    location: 'Sector 128, Noida Expressway',
    latitude: 28.5284,
    longitude: 77.3672,
    total_slots: 8,
    available_slots: 6,
    charging_speed: 'superfast',
    current_load: 25,
    price_per_unit: 14,
    waiting_time: 4,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec104-13',
    name: 'ChargeZone Superfast - Hazipur Food Street',
    location: 'Sector 104, Noida',
    latitude: 28.5441,
    longitude: 77.3512,
    total_slots: 6,
    available_slots: 3,
    charging_speed: 'superfast',
    current_load: 50,
    price_per_unit: 14,
    waiting_time: 9,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-noida-sec16-14',
    name: 'World Trade Tower EV Station',
    location: 'Sector 16, Noida',
    latitude: 28.5785,
    longitude: 77.3150,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 35,
    price_per_unit: 13,
    waiting_time: 6,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },

  // Greater Noida & Pari Chowk
  {
    id: 'st-gnoida-pari-15',
    name: 'Tata Power Mega EV Hub - Pari Chowk',
    location: 'Pari Chowk, Greater Noida',
    latitude: 28.4682,
    longitude: 77.5097,
    total_slots: 12,
    available_slots: 8,
    charging_speed: 'ultra',
    current_load: 33,
    price_per_unit: 16,
    waiting_time: 4,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-venice-16',
    name: 'ChargeZone Ultra Fast Hub - The Grand Venice Mall',
    location: 'Near Pari Chowk, Greater Noida',
    latitude: 28.4601,
    longitude: 77.5255,
    total_slots: 10,
    available_slots: 7,
    charging_speed: 'ultra',
    current_load: 30,
    price_per_unit: 15,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-expo-17',
    name: 'EESL Fast Charging Hub - India Expo Centre & Mart',
    location: 'Knowledge Park II, Greater Noida',
    latitude: 28.4619,
    longitude: 77.4988,
    total_slots: 14,
    available_slots: 11,
    charging_speed: 'ultra',
    current_load: 20,
    price_per_unit: 15,
    waiting_time: 2,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-sharda-18',
    name: 'Fortum Charge - Knowledge Park III',
    location: 'Near Sharda University, Greater Noida',
    latitude: 28.4727,
    longitude: 77.4876,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 33,
    price_per_unit: 12,
    waiting_time: 6,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-alpha1-19',
    name: 'Statiq EV Station - Alpha 1 Commercial Belt',
    location: 'Alpha 1, Greater Noida',
    latitude: 28.4776,
    longitude: 77.5034,
    total_slots: 8,
    available_slots: 5,
    charging_speed: 'superfast',
    current_load: 38,
    price_per_unit: 14,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-beta1-20',
    name: 'Tata Power EZ Charge - Beta 1 Central',
    location: 'Beta 1, Greater Noida',
    latitude: 28.4832,
    longitude: 77.5140,
    total_slots: 6,
    available_slots: 3,
    charging_speed: 'fast',
    current_load: 50,
    price_per_unit: 13,
    waiting_time: 8,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-delta1-21',
    name: 'Kazam Fast Charging Hub - Delta 1 Metro Station',
    location: 'Delta 1, Greater Noida',
    latitude: 28.4908,
    longitude: 77.5218,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 33,
    price_per_unit: 12,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-bic-22',
    name: 'Tata Power Ultra 150kW - Yamuna Expressway Hub',
    location: 'Near Buddh International Circuit, Greater Noida',
    latitude: 28.3496,
    longitude: 77.5338,
    total_slots: 16,
    available_slots: 13,
    charging_speed: 'ultra',
    current_load: 18,
    price_per_unit: 18,
    waiting_time: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-jaypee-23',
    name: 'Jio-bp pulse - Jaypee Greens Golf Resort',
    location: 'Surajpur, Greater Noida',
    latitude: 28.4879,
    longitude: 77.5020,
    total_slots: 8,
    available_slots: 6,
    charging_speed: 'superfast',
    current_load: 25,
    price_per_unit: 15,
    waiting_time: 3,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gnoida-ocp-24',
    name: 'Magenta ChargeGrid - Omaxe Connaught Place (OCP)',
    location: 'Sector Beta 2, Greater Noida',
    latitude: 28.4789,
    longitude: 77.5182,
    total_slots: 8,
    available_slots: 5,
    charging_speed: 'fast',
    current_load: 38,
    price_per_unit: 13,
    waiting_time: 7,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },

  // Greater Noida West (Noida Extension)
  {
    id: 'st-gwest-gaurcity-25',
    name: 'Jio-bp pulse Fast DC - Gaur City Mall',
    location: 'Gaur City 1, Greater Noida West',
    latitude: 28.6083,
    longitude: 77.4265,
    total_slots: 10,
    available_slots: 6,
    charging_speed: 'superfast',
    current_load: 40,
    price_per_unit: 14,
    waiting_time: 6,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gwest-charmurti-26',
    name: 'Statiq Supercharger - Char Murti Chowk',
    location: 'Gaur City 2, Greater Noida West',
    latitude: 28.6145,
    longitude: 77.4350,
    total_slots: 8,
    available_slots: 5,
    charging_speed: 'superfast',
    current_load: 37,
    price_per_unit: 14,
    waiting_time: 5,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'st-gwest-ace-27',
    name: 'Tata Power EZ - ACE City Hub',
    location: 'Sector 1, Greater Noida West',
    latitude: 28.5982,
    longitude: 77.4480,
    total_slots: 6,
    available_slots: 4,
    charging_speed: 'fast',
    current_load: 33,
    price_per_unit: 12,
    waiting_time: 7,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

// 1. Read fallbackStations.ts
const fallbackFile = path.join(__dirname, '..', 'src', 'data', 'fallbackStations.ts');
let content = fs.readFileSync(fallbackFile, 'utf8');

// Parse current fallback stations
const match = content.match(/export const fallbackStations: Station\[\] = (\[[\s\S]*?\]);/);
if (match) {
  const fn = new Function(`return ${match[1]}`);
  const current = fn();

  // Filter out existing noida placeholder
  const withoutOldNoida = current.filter(s => !s.id.includes('noida'));
  
  // Combine
  const merged = [...withoutOldNoida, ...noidaStations];

  const newTsContent = `import { Station } from '@/hooks/useStations';\n\nexport const fallbackStations: Station[] = ${JSON.stringify(merged, null, 2)};\n`;
  fs.writeFileSync(fallbackFile, newTsContent, 'utf8');
  console.log(`Updated fallbackStations.ts with ${merged.length} stations (${noidaStations.length} in Noida & Greater Noida)!`);

  // 2. Also update server/data/db.json
  const dbFile = path.join(__dirname, '..', 'server', 'data', 'db.json');
  if (fs.existsSync(dbFile)) {
    const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    db.stations = merged;
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), 'utf8');
    console.log(`Updated server/data/db.json with ${merged.length} stations!`);
  }
}
