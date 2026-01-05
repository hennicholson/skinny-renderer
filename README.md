# Skinny Renderer

Desktop app for rendering Skinny Studio motion graphics to MP4 video.

## Download

Download the latest release:
- **macOS**: `Skinny-Renderer-1.0.0.dmg` or `Skinny-Renderer-1.0.0-mac.zip`
- **Windows**: `Skinny-Renderer-Setup-1.0.0.exe`

## Usage

1. **Generate code** in Skinny Studio's Motion Graphics builder
2. **Copy the code** or download the .tsx file
3. **Open Skinny Renderer** and:
   - Paste the code (Cmd/Ctrl+V)
   - Or drag & drop the .tsx file
   - Or click "Open File"
4. **Adjust settings** (resolution, frame rate, duration)
5. **Click "Render Video"**
6. Your MP4 will be saved to `Movies/Skinny Renderer/`

## Building from Source

### Requirements
- Node.js 18+
- npm or yarn

### Development

```bash
# Install dependencies
npm install

# Run in development
npm start
```

### Building

```bash
# Build for macOS (creates .dmg and .zip)
npm run build:mac

# Build for Windows (creates .exe installer)
npm run build:win

# Build for both platforms
npm run build:all
```

Built apps will be in the `dist/` folder.

## macOS Installation Note

Since the app isn't signed with an Apple Developer certificate, macOS may block it:

1. Right-click the app and select "Open"
2. Click "Open" again in the dialog
3. The app will now open normally

Or run in Terminal:
```bash
xattr -cr /Applications/Skinny\ Renderer.app
```

## Tech Stack

- Electron
- Remotion
- React

---

Made with love by [Skinny Studio](https://skinnystudio.app)
