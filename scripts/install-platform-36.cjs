const { spawnSync } = require('child_process');
const path = require('path');

const javaHome = 'C:\\Users\\Deepak Singh\\.android-toolchain\\jdk17';
const androidHome = 'C:\\Users\\Deepak Singh\\.android-toolchain\\android-sdk';
const sdkManager = path.join(androidHome, 'cmdline-tools', 'latest', 'bin', 'sdkmanager.bat');

const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  PATH: `${path.join(javaHome, 'bin')};${process.env.PATH}`,
};

console.log('Installing platforms;android-36 via sdkmanager...');
const res = spawnSync(`"${sdkManager}"`, ['platforms;android-36'], {
  env,
  shell: true,
  stdio: 'inherit',
});

console.log('Result code:', res.status);
