// Alpha Garage desktop app (Mac and Windows).
// It opens the live app, so every update published to the website shows up here too.
const { app, BrowserWindow, shell, Menu } = require("electron");

const APP_URL = "https://alpha-garage.netlify.app/";

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 600,
    title: "Alpha Garage",
    backgroundColor: "#eef1f4",
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  win.loadURL(APP_URL);

  // Links to other websites open in the normal browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(APP_URL) || url.startsWith("blob:") || url.startsWith("data:")) return { action: "allow" };
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(APP_URL)) { e.preventDefault(); shell.openExternal(url); }
  });

  // If the internet is down when the app opens, show a simple retry page.
  win.webContents.on("did-fail-load", (_e, code, _desc, url) => {
    if (code === -3 || !url.startsWith(APP_URL)) return; // -3 = navigation cancelled
    win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(
      `<body style="font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0;background:#eef1f4;color:#16202a">
        <div style="text-align:center"><h2>No internet connection</h2><p>Alpha Garage needs the internet to reach your shop's data.</p>
        <button onclick="location.href='${APP_URL}'" style="font-size:16px;padding:10px 18px;border-radius:10px;border:0;background:#1f5fbf;color:#fff">Try again</button></div></body>`));
  });
}

Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
  { role: "editMenu" },
  { label: "View", submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }] },
  { role: "windowMenu" }
]));

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
