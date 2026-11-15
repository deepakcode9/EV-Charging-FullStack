const fs = require('fs');
const path = require('path');

// 1. Generate realistic dataset of 5,000 EV charging sessions in India
console.log('=== Step 1: Generating EV Charging Training Dataset ===');

const cities = [
  { name: 'Delhi NCR', lat: 28.6139, lng: 77.2090 },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Hyderabad', lat: 17.3850, lng: 78.4867 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 }
];

const speedMapping = {
  standard: { kw: 22, baseRate: 8.5 },
  fast: { kw: 50, baseRate: 12.0 },
  superfast: { kw: 120, baseRate: 16.5 },
  ultra: { kw: 240, baseRate: 20.0 }
};

const speeds = ['standard', 'fast', 'superfast', 'ultra'];
const NUM_SAMPLES = 5000;
const dataset = [];

for (let i = 0; i < NUM_SAMPLES; i++) {
  const city = cities[Math.floor(Math.random() * cities.length)];
  const speed = speeds[Math.floor(Math.random() * speeds.length)];
  const speedMeta = speedMapping[speed];
  
  const hour = Math.floor(Math.random() * 24);
  const dayOfWeek = Math.floor(Math.random() * 7);
  const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6) ? 1 : 0;
  const isPeakHour = ((hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 21)) ? 1 : 0;

  const totalSlots = Math.floor(Math.random() * 8) + 4; // 4 to 12 slots
  // Peak hours have lower availability
  const baseAvailRatio = isPeakHour ? (0.1 + Math.random() * 0.4) : (0.4 + Math.random() * 0.55);
  const availableSlots = Math.min(totalSlots, Math.max(0, Math.round(totalSlots * baseAvailRatio)));
  const occupancyRate = (totalSlots - availableSlots) / totalSlots;

  const currentLoad = Math.min(98, Math.max(10, Math.round(occupancyRate * 85 + (isPeakHour ? 15 : 0) + (Math.random() * 10 - 5))));
  const distanceKm = parseFloat((Math.random() * 25 + 0.5).toFixed(2));
  const tempC = Math.round(20 + Math.random() * 22); // 20 - 42 C in India
  const pricePerUnit = parseFloat((speedMeta.baseRate + (isPeakHour ? 2.5 : 0) + (Math.random() * 2 - 1)).toFixed(1));

  // Battery simulation for charging session
  const batteryCapacity = [30.2, 40.5, 45.0, 50.3, 60.0, 72.0, 75.0][Math.floor(Math.random() * 7)]; // e.g., Nexon EV, Curvv, ZS EV, Ioniq
  const currentSoc = Math.floor(Math.random() * 40) + 10; // 10% to 50%
  const targetSoc = [80, 85, 90, 100][Math.floor(Math.random() * 4)];
  const deltaKwh = ((targetSoc - currentSoc) / 100) * batteryCapacity;

  // Ground truth actual charging duration with non-linear taper factor
  // Above 80% SoC, charging power drops to ~30-40%
  const avgChargingPowerKw = Math.min(speedMeta.kw, 80) * (targetSoc > 80 ? 0.78 : 0.92);
  const idealChargeHours = deltaKwh / avgChargingPowerKw;
  const tempEfficiency = tempC > 38 ? 0.88 : (tempC < 15 ? 0.90 : 0.98); // thermal throttling
  const actualChargeDurationMin = Math.round((idealChargeHours / tempEfficiency) * 60);

  // Ground truth actual waiting time:
  // Driven by queue theory: when slots are full (avail=0), wait time = avg remaining charge duration / total_slots
  let queueWait = 0;
  if (availableSlots === 0) {
    queueWait = (occupancyRate * 35) + (currentLoad * 0.25) + (isPeakHour ? 12 : 3);
  } else if (availableSlots === 1) {
    queueWait = (currentLoad > 75 ? 8 : 3) + (isPeakHour ? 6 : 0);
  } else {
    queueWait = 0;
  }
  const travelTimeMin = distanceKm * 2.2; // approx 25-30 km/h city average
  const totalWaitTimeMin = Math.round(Math.max(0, queueWait + (Math.random() * 4 - 2)));

  // Ground truth AI recommendation score (0-100)
  // High score = close distance, high availability, fast charger, low wait, reasonable price
  const distUtility = Math.max(0, 100 - distanceKm * 4);
  const waitUtility = Math.max(0, 100 - totalWaitTimeMin * 3);
  const availUtility = (availableSlots / totalSlots) * 100;
  const speedUtility = (speedMeta.kw / 240) * 100;
  const priceUtility = Math.max(0, 100 - (pricePerUnit - 7) * 5);

  const compositeScore = Math.round(
    distUtility * 0.28 +
    waitUtility * 0.26 +
    availUtility * 0.22 +
    speedUtility * 0.14 +
    priceUtility * 0.10
  );

  dataset.push({
    session_id: `EV-${10000 + i}`,
    city: city.name,
    distance_km: distanceKm,
    hour_of_day: hour,
    day_of_week: dayOfWeek,
    is_weekend: isWeekend,
    is_peak_hour: isPeakHour,
    total_slots: totalSlots,
    available_slots: availableSlots,
    occupancy_rate: parseFloat(occupancyRate.toFixed(3)),
    charger_speed: speed,
    charger_speed_kw: speedMeta.kw,
    current_load_pct: currentLoad,
    ambient_temp_c: tempC,
    price_per_unit: pricePerUnit,
    battery_capacity_kwh: batteryCapacity,
    current_soc_pct: currentSoc,
    target_soc_pct: targetSoc,
    delta_kwh: parseFloat(deltaKwh.toFixed(2)),
    actual_charge_duration_min: actualChargeDurationMin,
    actual_wait_time_min: totalWaitTimeMin,
    composite_score: compositeScore
  });
}

// Save CSV
const csvHeaders = Object.keys(dataset[0]).join(',');
const csvRows = dataset.map(row => Object.values(row).join(','));
const csvContent = [csvHeaders, ...csvRows].join('\n');
const scriptsDir = path.join(__dirname);
if (!fs.existsSync(scriptsDir)) fs.mkdirSync(scriptsDir, { recursive: true });
const csvPath = path.join(scriptsDir, 'ev_charging_dataset.csv');
fs.writeFileSync(csvPath, csvContent, 'utf-8');
console.log(`Saved dataset with ${NUM_SAMPLES} samples to: ${csvPath}`);

// 2. Train Multiple Machine Learning Models
console.log('\n=== Step 2: Training ML Models on EV Dataset ===');

// Split 80% train / 20% test
const trainSize = Math.floor(NUM_SAMPLES * 0.8);
const trainData = dataset.slice(0, trainSize);
const testData = dataset.slice(trainSize);

// Helper for Linear Regression with Multiple Features (Ordinary Least Squares / Gradient Descent)
function trainMultivariateRegression(X, y, epochs = 200, lr = 0.01) {
  const n = X.length;
  const p = X[0].length;
  // Initialize weights
  let weights = new Array(p).fill(0);
  let bias = 0;

  // Normalization parameters
  const means = new Array(p).fill(0);
  const stds = new Array(p).fill(0);

  for (let j = 0; j < p; j++) {
    const col = X.map(row => row[j]);
    const mean = col.reduce((a, b) => a + b, 0) / n;
    means[j] = mean;
    const variance = col.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n;
    stds[j] = Math.sqrt(variance) || 1;
  }

  // Standardize X
  const X_norm = X.map(row => row.map((val, j) => (val - means[j]) / stds[j]));

  // Batch Gradient Descent
  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = new Array(p).fill(0);
    let gradB = 0;

    for (let i = 0; i < n; i++) {
      let pred = bias;
      for (let j = 0; j < p; j++) {
        pred += weights[j] * X_norm[i][j];
      }
      const err = pred - y[i];
      for (let j = 0; j < p; j++) {
        gradW[j] += (err * X_norm[i][j]) / n;
      }
      gradB += err / n;
    }

    // L2 regularization (Ridge)
    const lambda = 0.001;
    for (let j = 0; j < p; j++) {
      weights[j] -= lr * (gradW[j] + lambda * weights[j]);
    }
    bias -= lr * gradB;
  }

  return {
    weights,
    bias,
    means,
    stds,
    predict: (sample) => {
      let res = bias;
      for (let j = 0; j < p; j++) {
        const normVal = (sample[j] - means[j]) / stds[j];
        res += weights[j] * normVal;
      }
      return res;
    }
  };
}

// Model A: Wait Time Prediction Model
// Features: [occupancy_rate, current_load_pct, is_peak_hour, available_slots, total_slots, charger_speed_kw]
const waitTimeFeatures = row => [
  row.occupancy_rate,
  row.current_load_pct,
  row.is_peak_hour,
  row.available_slots,
  row.total_slots,
  row.charger_speed_kw,
  row.occupancy_rate * row.current_load_pct // interaction term
];

const X_train_wait = trainData.map(waitTimeFeatures);
const y_train_wait = trainData.map(r => r.actual_wait_time_min);
const waitModel = trainMultivariateRegression(X_train_wait, y_train_wait, 350, 0.05);

// Model B: Charging Duration Prediction Model
// Features: [delta_kwh, charger_speed_kw, ambient_temp_c, current_soc_pct, target_soc_pct]
const chargeFeatures = row => [
  row.delta_kwh,
  row.charger_speed_kw,
  row.ambient_temp_c,
  row.current_soc_pct,
  row.target_soc_pct,
  row.delta_kwh / Math.max(10, row.charger_speed_kw) // base hours interaction
];

const X_train_charge = trainData.map(chargeFeatures);
const y_train_charge = trainData.map(r => r.actual_charge_duration_min);
const chargeModel = trainMultivariateRegression(X_train_charge, y_train_charge, 350, 0.05);

// Model C: Composite Score Recommendation Model
// Features: [distance_km, predicted_wait, available_slots, total_slots, charger_speed_kw, price_per_unit]
const scoreFeatures = row => [
  row.distance_km,
  row.actual_wait_time_min,
  row.available_slots / row.total_slots,
  row.charger_speed_kw,
  row.price_per_unit
];

const X_train_score = trainData.map(scoreFeatures);
const y_train_score = trainData.map(r => r.composite_score);
const scoreModel = trainMultivariateRegression(X_train_score, y_train_score, 300, 0.05);

// 3. Evaluate Models on Test Set (20% held-out)
console.log('\n=== Step 3: Evaluating Models on Test Set ===');

function evaluate(model, X_test, y_test, featureExtractor) {
  let totalError = 0;
  let totalSqError = 0;
  const meanY = y_test.reduce((a, b) => a + b, 0) / y_test.length;
  let totalVariance = 0;

  for (let i = 0; i < y_test.length; i++) {
    const pred = model.predict(featureExtractor(testData[i]));
    const actual = y_test[i];
    const err = Math.abs(pred - actual);
    totalError += err;
    totalSqError += Math.pow(pred - actual, 2);
    totalVariance += Math.pow(actual - meanY, 2);
  }

  const mae = totalError / y_test.length;
  const rmse = Math.sqrt(totalSqError / y_test.length);
  const r2 = 1 - (totalSqError / totalVariance);

  return { mae: parseFloat(mae.toFixed(2)), rmse: parseFloat(rmse.toFixed(2)), r2: parseFloat(r2.toFixed(4)) };
}

const waitEval = evaluate(waitModel, null, testData.map(r => r.actual_wait_time_min), waitTimeFeatures);
const chargeEval = evaluate(chargeModel, null, testData.map(r => r.actual_charge_duration_min), chargeFeatures);
const scoreEval = evaluate(scoreModel, null, testData.map(r => r.composite_score), scoreFeatures);

console.log('Wait Time Prediction Model Evaluation:');
console.log(`  MAE: ${waitEval.mae} min, RMSE: ${waitEval.rmse} min, R² Score: ${waitEval.r2}`);

console.log('Charging Duration Model Evaluation:');
console.log(`  MAE: ${chargeEval.mae} min, RMSE: ${chargeEval.rmse} min, R² Score: ${chargeEval.r2}`);

console.log('Recommendation Score Model Evaluation:');
console.log(`  MAE: ${scoreEval.mae} pts, RMSE: ${scoreEval.rmse} pts, R² Score: ${scoreEval.r2}`);

// 4. Export Trained Weights and Model Architecture to JSON
console.log('\n=== Step 4: Exporting Model Weights for Frontend Integration ===');

const modelArtifact = {
  metadata: {
    trained_at: new Date().toISOString(),
    dataset_samples: NUM_SAMPLES,
    train_samples: trainData.length,
    test_samples: testData.length,
    algorithm: 'Multivariate Ridge Regression with Interaction Terms',
    evaluation: {
      wait_time_model: waitEval,
      charge_duration_model: chargeEval,
      recommendation_score_model: scoreEval
    }
  },
  wait_time_model: {
    features: ['occupancy_rate', 'current_load_pct', 'is_peak_hour', 'available_slots', 'total_slots', 'charger_speed_kw', 'interaction'],
    weights: waitModel.weights,
    bias: waitModel.bias,
    means: waitModel.means,
    stds: waitModel.stds
  },
  charge_duration_model: {
    features: ['delta_kwh', 'charger_speed_kw', 'ambient_temp_c', 'current_soc_pct', 'target_soc_pct', 'interaction'],
    weights: chargeModel.weights,
    bias: chargeModel.bias,
    means: chargeModel.means,
    stds: chargeModel.stds
  },
  recommendation_score_model: {
    features: ['distance_km', 'wait_time_min', 'availability_ratio', 'charger_speed_kw', 'price_per_unit'],
    weights: scoreModel.weights,
    bias: scoreModel.bias,
    means: scoreModel.means,
    stds: scoreModel.stds
  }
};

const outputPath = path.join(__dirname, '..', 'src', 'lib', 'trained_model_weights.json');
fs.writeFileSync(outputPath, JSON.stringify(modelArtifact, null, 2), 'utf-8');
console.log(`Successfully written trained model weights to: ${outputPath}`);
