const { spawnSync } = require('child_process');
const fs = require('fs');

const dest = 'C:/Users/Deepak Singh/.android-toolchain/jdk17';
if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

console.log('Extracting JDK 17 to:', dest);
const res = spawnSync('tar.exe', ['-xf', 'C:/Users/Deepak Singh/.android-toolchain/jdk17.zip', '-C', dest, '--strip-components', '1'], { stdio: 'inherit' });
console.log('Extraction status:', res.status);
