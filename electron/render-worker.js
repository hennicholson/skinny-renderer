// Render Worker - Runs in a separate Node process with correct HOME
// This script receives render parameters via process.argv and IPC

const path = require('path');
const fs = require('fs');

// Get parameters from argv
const args = JSON.parse(process.argv[2]);
const { renderDir, outputPath, bundleOutDir, appPath } = args;

async function render() {
  try {
    console.log('[Worker] Starting render...');
    console.log('[Worker] HOME:', process.env.HOME);
    console.log('[Worker] Render dir:', renderDir);
    console.log('[Worker] App path:', appPath);

    // Ensure .remotion directory exists
    const remotionDir = path.join(process.env.HOME, '.remotion');
    if (!fs.existsSync(remotionDir)) {
      fs.mkdirSync(remotionDir, { recursive: true });
    }

    const { bundle } = require('@remotion/bundler');
    const { renderMedia, selectComposition } = require('@remotion/renderer');

    // Send progress via IPC
    const sendProgress = (progress) => {
      if (process.send) {
        process.send({ type: 'progress', data: progress });
      }
    };

    sendProgress({ stage: 'bundling', percent: 10 });

    // Bundle with webpack override to resolve modules from app's node_modules
    const bundleLocation = await bundle({
      entryPoint: path.join(renderDir, 'index.ts'),
      outDir: bundleOutDir,
      rootDir: renderDir,
      webpackOverride: (config) => {
        // Add app's node_modules to module resolution
        config.resolve = config.resolve || {};
        config.resolve.modules = config.resolve.modules || [];
        config.resolve.modules.push(path.join(appPath, 'node_modules'));
        return config;
      },
      onProgress: (progress) => {
        sendProgress({ stage: 'bundling', percent: 10 + Math.round(progress * 20) });
      },
    });

    console.log('[Worker] Bundle complete:', bundleLocation);
    sendProgress({ stage: 'preparing', percent: 30 });

    // Get composition
    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: 'SkinnyMotion',
    });

    console.log('[Worker] Composition selected');
    sendProgress({ stage: 'rendering', percent: 35 });

    // Render
    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'h264',
      outputLocation: outputPath,
      onProgress: ({ progress }) => {
        const percent = 35 + Math.round(progress * 65);
        sendProgress({ stage: 'rendering', percent });
      },
    });

    console.log('[Worker] Render complete!');
    sendProgress({ stage: 'complete', percent: 100 });

    if (process.send) {
      process.send({ type: 'complete', outputPath });
    }

    process.exit(0);
  } catch (error) {
    console.error('[Worker] Error:', error);
    if (process.send) {
      process.send({ type: 'error', message: error.message });
    }
    process.exit(1);
  }
}

render();
