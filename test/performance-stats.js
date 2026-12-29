const noobs = require('../index.js');
const path = require('path');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function test() {
  const distPath = path.resolve(__dirname, '../dist');
  const logPath = path.resolve(__dirname, '../logs');
  const recordingPath = path.resolve(__dirname, '../recordings');

  noobs.Init(distPath, logPath, (msg) => console.log('Callback:', msg));
  noobs.ResetVideoContext(30, 1920, 1080);
  noobs.SetBuffering(true, 30, 500);
  noobs.SetRecordingCfg(recordingPath, 'mp4');

  await sleep(2000);
  console.log('Idle:', noobs.GetPerformanceStats());

  noobs.StartBuffer();

  for (let i = 0; i < 3; i++) {
    await sleep(1000);
    console.log('Buffering:', noobs.GetPerformanceStats());
  }

  noobs.ForceStopRecording();
  await sleep(1000);
  console.log('Stopped:', noobs.GetPerformanceStats());

  noobs.StartBuffer();
  await sleep(1000);
  console.log('Restarted:', noobs.GetPerformanceStats());

  noobs.Shutdown();
}

test();
