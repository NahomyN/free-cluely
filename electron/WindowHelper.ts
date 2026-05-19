import { app, BrowserWindow, screen } from "electron"
import { AppState } from "main"
import path from "node:path"

const isDev = process.env.NODE_ENV === "development"

const startUrl = isDev
  ? "http://localhost:5180"
  : `file://${path.join(app.getAppPath(), "dist/index.html")}`

const iconPath = app.isPackaged
  ? path.join(process.resourcesPath, "icon.png")
  : path.join(app.getAppPath(), "build", "icon.png")

// Single source of geometry. The window is frameless + transparent, so the
// frame rect and the content rect are identical: we use getBounds/setBounds
// EVERYWHERE. Mixing getContentBounds with getBounds was what made the blob
// creep by a title-bar's height on every screenshot.
const DEFAULT_WIDTH = 460
const DEFAULT_HEIGHT = 240
const MIN_HEIGHT = 96
// Resting gap between the blob's bottom edge and the top of the taskbar so it
// hovers just above the Windows Start button instead of kissing the edge.
const BOTTOM_GAP = 12

export class WindowHelper {
  private mainWindow: BrowserWindow | null = null
  private windowPosition: { x: number; y: number } | null = null
  private windowSize: { width: number; height: number } | null = null
  private appState: AppState

  private screenWidth: number = 0
  private screenHeight: number = 0
  private step: number = 50
  private currentX: number = 0
  private currentY: number = 0

  private fadeTimer: NodeJS.Timeout | null = null

  constructor(appState: AppState) {
    this.appState = appState
  }

  // Visibility is read from the OS window itself, never from a cached boolean.
  // A hand-maintained mirror desynced (screenshot hide/show races) and stranded
  // the toggle into a state where it only ever "showed", so hide stopped
  // responding. isVisible() is now the single authority.
  public isVisible(): boolean {
    return Boolean(
      this.mainWindow &&
        !this.mainWindow.isDestroyed() &&
        this.mainWindow.isVisible()
    )
  }

  public setWindowDimensions(width: number, height: number): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return

    const newHeight = Math.max(MIN_HEIGHT, Math.ceil(height))

    // Width is intentionally frozen. Sub-pixel scrollWidth wobble creates a
    // feedback loop and any x-anchoring strategy drifts the window. Only the
    // bottom edge moves as content height changes.
    void width

    const current = this.mainWindow.getBounds()
    if (current.height === newHeight) return

    // Anchor top-left: x and y are taken from the live window, so the window
    // grows/shrinks downward and never walks across the screen.
    this.mainWindow.setBounds({
      x: current.x,
      y: current.y,
      width: current.width,
      height: newHeight
    })

    this.windowPosition = { x: current.x, y: current.y }
    this.windowSize = { width: current.width, height: newHeight }
    this.currentX = current.x
    this.currentY = current.y
  }

  public createWindow(): void {
    if (this.mainWindow !== null) return

    const primaryDisplay = screen.getPrimaryDisplay()
    const workArea = primaryDisplay.workAreaSize
    this.screenWidth = workArea.width
    this.screenHeight = workArea.height

    const windowSettings: Electron.BrowserWindowConstructorOptions = {
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
      minWidth: 360,
      minHeight: MIN_HEIGHT,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: true,
        preload: path.join(__dirname, "preload.js")
      },
      show: false,
      alwaysOnTop: true,
      // Frameless + transparent: the window IS the glass blob. No OS title bar
      // means content rect == frame rect (kills the coordinate-space drift)
      // and there is no opaque chrome around the ephemeral UI.
      frame: false,
      transparent: true,
      fullscreenable: false,
      hasShadow: false,
      icon: iconPath,
      focusable: true,
      // Size is content-driven from the renderer; the user never hand-resizes.
      resizable: false,
      movable: true,
      skipTaskbar: true,
      x: 100,
      y: 100
    }

    this.mainWindow = new BrowserWindow(windowSettings)
    if (isDev && process.env.CASEPANEL_OPEN_DEVTOOLS === "1") {
      this.mainWindow.webContents.openDevTools({ mode: "detach" })
    }
    // Keep the overlay out of its own screenshots / screen shares.
    this.mainWindow.setContentProtection(true)

    if (process.platform === "darwin") {
      this.mainWindow.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true
      })
      this.mainWindow.setHiddenInMissionControl(true)
      this.mainWindow.setAlwaysOnTop(true, "floating")
    }

    if (process.platform === "linux") {
      this.mainWindow.setFocusable(true)
    }

    this.mainWindow.setSkipTaskbar(true)
    this.mainWindow.setAlwaysOnTop(true)

    this.mainWindow.loadURL(startUrl).catch((err) => {
      console.error("Failed to load URL:", err)
    })

    // Center after loading. Production stays hidden until Ctrl+Shift+Space.
    this.mainWindow.once("ready-to-show", () => {
      if (!this.mainWindow) return

      this.centerWindow()
      if (isDev) {
        this.mainWindow.setOpacity(1)
        this.mainWindow.show()
        this.mainWindow.focus()
      } else {
        this.mainWindow.setOpacity(0)
      }
      this.mainWindow.setAlwaysOnTop(true)
      console.log("Window is ready and centered")
    })

    const bounds = this.mainWindow.getBounds()
    this.windowPosition = { x: bounds.x, y: bounds.y }
    this.windowSize = { width: bounds.width, height: bounds.height }
    this.currentX = bounds.x
    this.currentY = bounds.y

    this.setupWindowListeners()
  }

  private setupWindowListeners(): void {
    if (!this.mainWindow) return

    this.mainWindow.on("move", () => {
      if (this.mainWindow) {
        const bounds = this.mainWindow.getBounds()
        this.windowPosition = { x: bounds.x, y: bounds.y }
        this.currentX = bounds.x
        this.currentY = bounds.y
      }
    })

    this.mainWindow.on("resize", () => {
      if (this.mainWindow) {
        const bounds = this.mainWindow.getBounds()
        this.windowSize = { width: bounds.width, height: bounds.height }
      }
    })

    this.mainWindow.on("closed", () => {
      this.mainWindow = null
      this.windowPosition = null
      this.windowSize = null
    })
  }

  public getMainWindow(): BrowserWindow | null {
    return this.mainWindow
  }

  // Short opacity ramp so the overlay materialises / dissolves instead of
  // popping. Any in-flight fade is cancelled so rapid toggles stay coherent.
  private fade(
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void
  ): void {
    const win = this.mainWindow
    if (!win || win.isDestroyed()) return

    if (this.fadeTimer) {
      clearInterval(this.fadeTimer)
      this.fadeTimer = null
    }

    const steps = 8
    const stepMs = Math.max(8, Math.round(durationMs / steps))
    let i = 0
    win.setOpacity(from)

    this.fadeTimer = setInterval(() => {
      i += 1
      const t = i / steps
      if (!this.mainWindow || this.mainWindow.isDestroyed()) {
        if (this.fadeTimer) clearInterval(this.fadeTimer)
        this.fadeTimer = null
        return
      }
      this.mainWindow.setOpacity(from + (to - from) * t)
      if (i >= steps) {
        if (this.fadeTimer) clearInterval(this.fadeTimer)
        this.fadeTimer = null
        this.mainWindow.setOpacity(to)
        onDone?.()
      }
    }, stepMs)
  }

  public hideMainWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.warn("Main window does not exist or is destroyed.")
      return
    }
    if (!this.mainWindow.isVisible()) return

    const bounds = this.mainWindow.getBounds()
    this.windowPosition = { x: bounds.x, y: bounds.y }
    this.windowSize = { width: bounds.width, height: bounds.height }

    const win = this.mainWindow
    this.fade(win.getOpacity(), 0, 110, () => {
      if (win && !win.isDestroyed()) {
        win.hide()
        win.setOpacity(1) // reset so a non-faded show still appears
      }
    })
  }

  public showMainWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.warn("Main window does not exist or is destroyed.")
      return
    }
    if (this.mainWindow.isVisible()) return

    // Deliberately do NOT re-apply stored bounds here. Re-applying a stale
    // rect on every show is what made the blob jump after screenshots; the
    // window keeps whatever position it already had.
    this.mainWindow.setOpacity(0)
    this.mainWindow.show()
    this.mainWindow.focus()
    this.mainWindow.setAlwaysOnTop(true)
    this.fade(0, 1, 140)
  }

  public toggleMainWindow(): void {
    if (this.isVisible()) {
      this.hideMainWindow()
    } else {
      this.showMainWindow()
    }
  }

  // Horizontally centred, vertically anchored just above the taskbar so the
  // overlay opens right over the Windows Start button rather than dead-centre.
  // workAreaSize already excludes the taskbar, so (height - h - BOTTOM_GAP) is
  // the gap above Start. Content growth still extends the bottom edge downward
  // (top-left is anchored in setWindowDimensions); this only sets where the
  // blob first lands.
  private centerWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      return
    }

    const primaryDisplay = screen.getPrimaryDisplay()
    const workArea = primaryDisplay.workAreaSize
    const windowBounds = this.mainWindow.getBounds()
    const windowWidth = windowBounds.width || DEFAULT_WIDTH
    const windowHeight = windowBounds.height || DEFAULT_HEIGHT
    const centerX = Math.floor((workArea.width - windowWidth) / 2)
    const bottomY = Math.max(
      0,
      workArea.height - windowHeight - BOTTOM_GAP
    )

    this.mainWindow.setBounds({
      x: centerX,
      y: bottomY,
      width: windowWidth,
      height: windowHeight
    })

    this.windowPosition = { x: centerX, y: bottomY }
    this.windowSize = { width: windowWidth, height: windowHeight }
    this.currentX = centerX
    this.currentY = bottomY
  }

  public centerAndShowWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.warn("Main window does not exist or is destroyed.")
      return
    }

    this.centerWindow()
    if (!this.mainWindow.isVisible()) {
      this.mainWindow.setOpacity(0)
      this.mainWindow.show()
      this.mainWindow.focus()
      this.mainWindow.setAlwaysOnTop(true)
      this.fade(0, 1, 140)
    } else {
      this.mainWindow.focus()
      this.mainWindow.setAlwaysOnTop(true)
    }

    console.log("Window centered and shown")
  }

  public moveWindowRight(): void {
    if (!this.mainWindow) return

    const windowWidth = this.windowSize?.width || 0
    const halfWidth = windowWidth / 2

    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentX = Math.min(
      this.screenWidth - halfWidth,
      this.currentX + this.step
    )
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  public moveWindowLeft(): void {
    if (!this.mainWindow) return

    const windowWidth = this.windowSize?.width || 0
    const halfWidth = windowWidth / 2

    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentX = Math.max(-halfWidth, this.currentX - this.step)
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  public moveWindowDown(): void {
    if (!this.mainWindow) return

    const windowHeight = this.windowSize?.height || 0
    const halfHeight = windowHeight / 2

    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentY = Math.min(
      this.screenHeight - halfHeight,
      this.currentY + this.step
    )
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  public moveWindowUp(): void {
    if (!this.mainWindow) return

    const windowHeight = this.windowSize?.height || 0
    const halfHeight = windowHeight / 2

    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentY = Math.max(-halfHeight, this.currentY - this.step)
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }
}
