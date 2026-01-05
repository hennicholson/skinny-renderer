// Skinny Renderer - Electron Main Process
// Uses child_process.fork to run Remotion in a separate process with correct HOME

const os = require('os');
const path = require('path');
const fs = require('fs');
const { fork } = require('child_process');
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');

let mainWindow;

// Get user's home directory safely
function getHomePath() {
  try {
    const home = app.getPath('home');
    if (home && home !== '/' && home !== '') {
      return home;
    }
  } catch (e) {}

  const osHome = os.homedir();
  if (osHome && osHome !== '/' && osHome !== '') {
    return osHome;
  }

  return os.tmpdir();
}

// Get output directory
function getOutputDir() {
  const home = getHomePath();
  const moviesDir = path.join(home, 'Movies', 'Skinny Renderer');
  if (!fs.existsSync(moviesDir)) {
    fs.mkdirSync(moviesDir, { recursive: true });
  }
  return moviesDir;
}

// Get temp directory safely
function getTempPath() {
  try {
    return app.getPath('temp');
  } catch (e) {
    return os.tmpdir();
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0a0a0a',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
    },
  });

  mainWindow.loadFile('src/index.html');

  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(() => {
  const homePath = getHomePath();
  console.log('[App] Home path:', homePath);
  console.log('[App] App path:', app.getAppPath());

  // Create .remotion directory proactively
  const remotionDir = path.join(homePath, '.remotion');
  if (!fs.existsSync(remotionDir)) {
    try {
      fs.mkdirSync(remotionDir, { recursive: true });
      console.log('[App] Created .remotion directory');
    } catch (e) {
      console.log('[App] Could not create .remotion:', e.message);
    }
  }

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Handle preview build - returns success so the canvas preview can display
ipcMain.handle('build-preview', async (event, { code, settings }) => {
  // For now, just return success - the frontend uses a canvas-based preview
  // A full Remotion preview would require bundling which is slow
  return { success: true };
});

// Font import mappings for @remotion/google-fonts
const FONT_IMPORTS = {
  Inter: `import { loadFont } from '@remotion/google-fonts/Inter';\nconst { fontFamily } = loadFont();`,
  Geist: `import { loadFont } from '@remotion/google-fonts/Geist';\nconst { fontFamily } = loadFont();`,
  Roboto: `import { loadFont } from '@remotion/google-fonts/Roboto';\nconst { fontFamily } = loadFont();`,
  SpaceGrotesk: `import { loadFont } from '@remotion/google-fonts/SpaceGrotesk';\nconst { fontFamily } = loadFont();`,
  Poppins: `import { loadFont } from '@remotion/google-fonts/Poppins';\nconst { fontFamily } = loadFont();`,
  Montserrat: `import { loadFont } from '@remotion/google-fonts/Montserrat';\nconst { fontFamily } = loadFont();`,
};

// Handle render request using forked process
ipcMain.handle('render-video', async (event, { code, settings }) => {
  const { width, height, fps, duration, font = 'Inter' } = settings;
  const outputDir = getOutputDir();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outputPath = path.join(outputDir, `skinny-motion-${timestamp}.mp4`);
  const tempPath = getTempPath();
  const homePath = getHomePath();

  return new Promise(async (resolve) => {
    try {
      // Create render directory
      const renderDir = path.join(tempPath, 'skinny-renderer', `render-${Date.now()}`);
      fs.mkdirSync(renderDir, { recursive: true });

      // Create bundle output directory
      const bundleOutDir = path.join(tempPath, 'remotion-bundle', `bundle-${Date.now()}`);
      fs.mkdirSync(bundleOutDir, { recursive: true });

      console.log('[Render] Starting...');
      console.log('[Render] HOME:', homePath);
      console.log('[Render] Render dir:', renderDir);
      console.log('[Render] Output:', outputPath);

      // Clean up the code
      let cleanCode = code
        .replace(/import\s+.*?from\s+['"]remotion['"];?\s*/g, '')
        .replace(/import\s+React.*?from\s+['"]react['"];?\s*/g, '')
        .replace(/import\s+\{[^}]*\}\s+from\s+['"]remotion['"];?\s*/g, '')
        .replace(/export\s+default\s+GeneratedVideo\s*;?\s*/g, '')
        .trim();

      // Get font import for selected font
      const fontImport = FONT_IMPORTS[font] || FONT_IMPORTS.Inter;
      console.log('[Render] Using font:', font);

      // Write component file with font support
      const wrappedCode = `
import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
  Easing,
  Audio,
  Img,
  Video,
  OffthreadVideo,
  staticFile,
} from 'remotion';
${fontImport}

${cleanCode}

// Export with font family applied
const GeneratedVideoWithFont = () => (
  <div style={{ fontFamily }}>
    <GeneratedVideo />
  </div>
);

export default GeneratedVideoWithFont;
`;
      fs.writeFileSync(path.join(renderDir, 'GeneratedVideo.tsx'), wrappedCode);

      // Create Root composition
      const rootCode = `
import React from 'react';
import { Composition } from 'remotion';
import GeneratedVideo from './GeneratedVideo';

export const RemotionRoot = () => {
  return (
    <Composition
      id="SkinnyMotion"
      component={GeneratedVideo}
      durationInFrames={${duration * fps}}
      fps={${fps}}
      width={${width}}
      height={${height}}
    />
  );
};
`;
      fs.writeFileSync(path.join(renderDir, 'Root.tsx'), rootCode);

      // Create index file
      const indexCode = `
import { registerRoot } from 'remotion';
import { RemotionRoot } from './Root';

registerRoot(RemotionRoot);
`;
      fs.writeFileSync(path.join(renderDir, 'index.ts'), indexCode);

      // Send progress update
      const sendProgress = (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('render-progress', progress);
        }
      };

      sendProgress({ stage: 'bundling', percent: 5 });

      // Find the worker script
      const appPath = app.getAppPath();
      const workerPath = path.join(appPath, 'electron', 'render-worker.js');

      console.log('[Render] Worker path:', workerPath);
      console.log('[Render] Worker exists:', fs.existsSync(workerPath));

      // Build environment for the forked process
      const workerEnv = {
        ...process.env,
        HOME: homePath,
        USERPROFILE: homePath,
        TMPDIR: tempPath,
        TEMP: tempPath,
        TMP: tempPath,
        // Important: Set NODE_PATH to find modules
        NODE_PATH: path.join(appPath, 'node_modules'),
      };

      // Fork the worker process with explicit environment
      const workerArgs = JSON.stringify({
        renderDir,
        outputPath,
        bundleOutDir,
        appPath,
      });

      const worker = fork(workerPath, [workerArgs], {
        env: workerEnv,
        cwd: appPath,
        stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
      });

      worker.stdout.on('data', (data) => {
        console.log('[Worker stdout]', data.toString());
      });

      worker.stderr.on('data', (data) => {
        console.error('[Worker stderr]', data.toString());
      });

      worker.on('message', (message) => {
        console.log('[Worker message]', message);

        if (message.type === 'progress') {
          sendProgress(message.data);
        } else if (message.type === 'complete') {
          // Cleanup
          try {
            fs.rmSync(renderDir, { recursive: true, force: true });
            fs.rmSync(bundleOutDir, { recursive: true, force: true });
          } catch (e) {}

          resolve({ success: true, outputPath: message.outputPath });
        } else if (message.type === 'error') {
          resolve({ success: false, error: message.message });
        }
      });

      worker.on('error', (error) => {
        console.error('[Worker error]', error);
        resolve({ success: false, error: error.message });
      });

      worker.on('exit', (code) => {
        console.log('[Worker exit]', code);
        if (code !== 0) {
          resolve({ success: false, error: `Worker exited with code ${code}` });
        }
      });

    } catch (error) {
      console.error('[Render] Error:', error);
      resolve({ success: false, error: error.message });
    }
  });
});

// Handle open output folder
ipcMain.handle('open-output-folder', async () => {
  const outputDir = getOutputDir();
  shell.openPath(outputDir);
});

// Handle file dialog
ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'TypeScript/JavaScript', extensions: ['tsx', 'ts', 'jsx', 'js'] }],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const content = fs.readFileSync(result.filePaths[0], 'utf-8');
    return { success: true, content, path: result.filePaths[0] };
  }

  return { success: false };
});

// Handle reveal in finder/explorer
ipcMain.handle('reveal-file', async (event, filePath) => {
  shell.showItemInFolder(filePath);
});
