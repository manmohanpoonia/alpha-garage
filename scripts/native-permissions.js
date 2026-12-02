// Adds the camera and photo permissions the phone apps need for "Take a picture" on parts invoices.
// Safe to run more than once. Runs automatically with `npm run phone:setup` and `npm run phone:sync`.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");

// iPhone: Info.plist usage messages (iOS shows these when it asks for permission)
const plist = path.join(root, "ios", "App", "App", "Info.plist");
if (fs.existsSync(plist)) {
  let s = fs.readFileSync(plist, "utf8");
  const add = (key, text) => {
    if (s.includes(`<key>${key}</key>`)) return;
    s = s.replace(/<dict>/, `<dict>\n\t<key>${key}</key>\n\t<string>${text}</string>`);
  };
  add("NSCameraUsageDescription", "Take pictures of parts invoices.");
  add("NSPhotoLibraryUsageDescription", "Attach pictures of parts invoices.");
  add("NSPhotoLibraryAddUsageDescription", "Save invoice PDFs and pictures.");
  fs.writeFileSync(plist, s);
  console.log("iPhone permissions OK");
} else console.log("No iPhone project yet (run npm run phone:setup on the Mac).");

// Android: camera permission
const manifest = path.join(root, "android", "app", "src", "main", "AndroidManifest.xml");
if (fs.existsSync(manifest)) {
  let s = fs.readFileSync(manifest, "utf8");
  if (!s.includes("android.permission.CAMERA")) {
    s = s.replace(/<\/manifest>\s*$/, '    <uses-permission android:name="android.permission.CAMERA" />\n</manifest>\n');
  }
  fs.writeFileSync(manifest, s);
  console.log("Android permissions OK");
} else console.log("No Android project yet.");
