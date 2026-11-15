const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const sdkDir = 'C:/Users/Deepak Singh/.android-toolchain/android-sdk';
const latestDir = path.join(sdkDir, 'cmdline-tools', 'latest');
if (!fs.existsSync(latestDir)) fs.mkdirSync(latestDir, { recursive: true });

console.log('Extracting cmdline-tools into:', latestDir);
const res = spawnSync('tar.exe', ['-xf', 'C:/Users/Deepak Singh/.android-toolchain/cmdline-tools.zip', '-C', latestDir, '--strip-components', '1'], { stdio: 'inherit' });
console.log('Extraction status:', res.status);
