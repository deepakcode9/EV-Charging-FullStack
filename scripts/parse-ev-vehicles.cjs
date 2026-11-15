const fs = require('fs');
const path = require('path');

const csvRaw = `brand,model,variant,battery_size_kWh,range_km
Tata Motors,Tiago EV,Medium Range,19.2,226
Tata Motors,Tiago EV,Long Range,24.0,285
Tata Motors,Tigor EV,XE,26.0,315
Tata Motors,Tigor EV,XM,26.0,315
Tata Motors,Tigor EV,XZ+,26.0,315
Tata Motors,Punch EV,Smart 25 kWh,25.0,260
Tata Motors,Punch EV,Adventure 25 kWh,25.0,260
Tata Motors,Punch EV,Smart+ 35 kWh,35.0,365
Tata Motors,Punch EV,Adventure 35 kWh,35.0,365
Tata Motors,Punch EV,Empowered 35 kWh,35.0,365
Tata Motors,Nexon EV,30 kWh,30.0,275
Tata Motors,Nexon EV,45 kWh,45.0,489
Tata Motors,Curvv EV,45 kWh,45.0,502
Tata Motors,Curvv EV,55 kWh,55.0,585
Tata Motors,Harrier EV,65 kWh,65.0,538
Tata Motors,Harrier EV,75 kWh,75.0,627
Tata Motors,Sierra EV,63 kWh,63.0,566
Tata Motors,Sierra EV,75 kWh,75.0,665
MG,Comet EV,Executive,17.3,230
MG,Comet EV,Excite,17.3,230
MG,Comet EV,Exclusive,17.3,230
MG,Windsor EV,38 kWh,38.0,332
MG,Windsor EV,Pro 52.9 kWh,52.9,449
MG,ZS EV,50.3 kWh,50.3,461
MG,M9,90 kWh,90.0,548
MG,Hector Tomahawk EV,69.2 kWh,69.2,517
Mahindra,XUV400,EC Pro 34.5 kWh,34.5,375
Mahindra,XUV400,EL Pro 39.4 kWh,39.4,456
Mahindra,XUV 3XO EV,39.4 kWh,39.4,285
Mahindra,BE 6,59 kWh,59.0,557
Mahindra,BE 6,79 kWh,79.0,683
Mahindra,XEV 9e,59 kWh,59.0,542
Mahindra,XEV 9e,79 kWh,79.0,656
Maruti Suzuki,e Vitara,Delta 49 kWh,49.0,440
Maruti Suzuki,e Vitara,Zeta 61.1 kWh,61.1,543
Maruti Suzuki,e Vitara,Alpha 61.1 kWh,61.1,543
Toyota,Urban Cruiser Ebella,49 kWh,49.0,440
Toyota,Urban Cruiser Ebella,61 kWh,61.0,543
Hyundai,Creta Electric,42 kWh,42.0,390
Hyundai,Creta Electric,51.4 kWh,51.4,510
Hyundai,IONIQ 5,72.6 kWh,72.6,631
Hyundai,Kona Electric,39.2 kWh,39.2,452
Kia,EV6,GT-Line AWD 84 kWh,84.0,650
Kia,EV9,GT-Line AWD 99.8 kWh,99.8,561
Kia,Carens Clavis EV,42 kWh,42.0,404
Kia,Carens Clavis EV,51.4 kWh,51.4,490
Kia,Syros EV,42 kWh,42.0,443
Kia,Syros EV,51.4 kWh,51.4,526
BYD,Atto 3,Dynamic 49.92 kWh,49.92,468
BYD,Atto 3,Premium 60.48 kWh,60.48,521
BYD,eMAX 7,Premium 55.4 kWh,55.4,420
BYD,eMAX 7,Superior 71.8 kWh,71.8,530
BYD,Seal,Dynamic 61.44 kWh,61.44,510
BYD,Seal,Premium 82.56 kWh,82.56,650
BYD,Seal,Performance 82.56 kWh,82.56,580
BYD,Sealion 7,Premium 82.56 kWh,82.56,567
BYD,Sealion 7,Performance 82.56 kWh,82.56,542
BYD,Denza Z9 GT,122.5 kWh,122.5,670
BYD,Denza D9,115 kWh,115.0,730
Citroën,ë-C3,29.2 kWh,29.2,320
VinFast,VF 6,59.6 kWh,59.6,468
VinFast,VF 7,59.6 kWh,59.6,438
VinFast,VF 7,70 kWh,70.0,532
VinFast,Limo Green,60.13 kWh,60.13,512
Vayve Mobility,Eva,9 kWh,9.0,125
Vayve Mobility,Eva,18 kWh,18.0,250
Volvo,EX40,69 kWh,69.0,475
Volvo,EC40,69 kWh,69.0,505
Volvo,EX90,106 kWh,106.0,625
BMW,iX1,66.4 kWh,66.4,531
BMW,iX,xDrive50 111.5 kWh,111.5,575
BMW,i7,101.7 kWh,101.7,686
Mercedes-Benz,EQA,70.5 kWh,70.5,560
Mercedes-Benz,EQB,70.5 kWh,70.5,535
Mercedes-Benz,EQE SUV,90.56 kWh,90.56,550
Mercedes-Benz,EQS SUV,122 kWh,122.0,809
Mercedes-Benz,GLC Electric,94 kWh,94.0,711
Audi,Q8 e-tron,50 quattro 95 kWh,95.0,491
Audi,Q8 e-tron,55 quattro 114 kWh,114.0,582
Tesla,Model Y,Standard Range,60.0,455
Tesla,Model Y,Long Range,82.0,533
Lexus,RZ,,71.4,440
Porsche,Macan Electric,,100.0,613
Porsche,Taycan,,105.0,590
Mini,Countryman Electric,,66.45,462`;

const defaultRanges = {
  'Tesla-Model Y-Standard Range': 455,
  'Tesla-Model Y-Long Range': 533,
  'Lexus-RZ-': 440,
  'Porsche-Macan Electric-': 613,
  'Porsche-Taycan-': 590,
  'Mini-Countryman Electric-': 462
};

const lines = csvRaw.trim().split('\n').slice(1);
const vehicles = [];
const seenIds = new Set();

// Keep backward compatibility for key test IDs
const idAliases = {
  'Tata Motors-Nexon EV-45 kWh': 'tata-nexon-ev-max',
  'Tata Motors-Punch EV-Smart+ 35 kWh': 'tata-punch-ev',
  'Tata Motors-Tiago EV-Long Range': 'tata-tiago-ev',
  'MG-ZS EV-50.3 kWh': 'mg-zs-ev',
  'Mahindra-XUV400-EL Pro 39.4 kWh': 'mahindra-xuv400',
  'Hyundai-IONIQ 5-72.6 kWh': 'hyundai-ioniq-5',
  'BYD-Atto 3-Premium 60.48 kWh': 'byd-atto-3'
};

function getDcChargeKw(brand, cap, model) {
  if (brand === 'Porsche' || brand === 'Hyundai' && model.includes('IONIQ') || brand === 'Kia' && (model.includes('EV6') || model.includes('EV9'))) return 240;
  if (brand === 'Audi' || brand === 'BMW' || brand === 'Mercedes-Benz' || brand === 'Tesla') return 170;
  if (brand === 'BYD') return 120;
  if (brand === 'Volvo' || brand === 'VinFast') return 100;
  if (cap >= 60) return 100;
  if (cap >= 40) return 60;
  if (cap >= 25) return 50;
  return 30;
}

for (const line of lines) {
  const parts = line.split(',');
  if (parts.length < 4) continue;
  const brand = parts[0].trim();
  const model = parts[1].trim();
  const variant = parts[2] ? parts[2].trim() : '';
  const cap = parseFloat(parts[3].trim());
  let range = parts[4] ? parseFloat(parts[4].trim()) : undefined;

  const key = `${brand}-${model}-${variant}`;
  if (!range || isNaN(range)) {
    range = defaultRanges[key] || Math.round(cap * 6.5);
  }

  let id = idAliases[key];
  if (!id) {
    id = `${brand}-${model}${variant ? '-' + variant : ''}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  // Ensure unique id
  let finalId = id;
  let counter = 2;
  while (seenIds.has(finalId)) {
    finalId = `${id}-${counter}`;
    counter++;
  }
  seenIds.add(finalId);

  const efficiency = Number(((cap / range) * 100).toFixed(1));
  const maxDc = getDcChargeKw(brand, cap, model);

  vehicles.push({
    id: finalId,
    brand,
    model: variant ? `${model} ${variant}` : model,
    variant: variant || undefined,
    batteryCapacityKwh: cap,
    realRangeKm: range,
    rangeKm: range,
    maxDcChargeKw: maxDc,
    connectorType: 'CCS-2',
    efficiencyKwhPer100Km: efficiency
  });
}

// Add 2-wheelers at the end
vehicles.push(
  {
    id: 'ather-450x',
    brand: 'Ather Energy',
    model: '450X Gen 3 (2-Wheeler)',
    variant: 'Gen 3',
    batteryCapacityKwh: 3.7,
    realRangeKm: 105,
    rangeKm: 105,
    maxDcChargeKw: 15,
    connectorType: 'Ather Fast',
    efficiencyKwhPer100Km: 3.5
  },
  {
    id: 'ola-s1-pro',
    brand: 'Ola Electric',
    model: 'S1 Pro Gen 2 (2-Wheeler)',
    variant: 'Gen 2',
    batteryCapacityKwh: 4.0,
    realRangeKm: 130,
    rangeKm: 130,
    maxDcChargeKw: 15,
    connectorType: 'Type 2',
    efficiencyKwhPer100Km: 3.1
  }
);

console.log('Parsed vehicles:', vehicles.length);
console.log('First 5:', vehicles.slice(0, 5));

const tsContent = `export interface EVVehicle {
  id: string;
  brand: string;
  model: string;
  variant?: string;
  batteryCapacityKwh: number;
  realRangeKm: number;
  rangeKm?: number;
  maxDcChargeKw: number;
  connectorType: 'CCS-2' | 'Type 2' | 'GB/T' | 'CHAdeMO' | 'Ather Fast';
  efficiencyKwhPer100Km: number;
  imageUrl?: string;
}

export const EV_VEHICLES: EVVehicle[] = ${JSON.stringify(vehicles, null, 2)};
`;

fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'evVehicles.ts'), tsContent, 'utf8');
console.log('Successfully written src/data/evVehicles.ts');
