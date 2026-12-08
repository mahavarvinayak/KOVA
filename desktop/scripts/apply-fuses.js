/**
 * Production Electron Fuse Hardening Script.
 * Run after `electron-builder` packaging to lock down RunAsNode, Node CLI inspection,
 * and enforce ASAR-only loading for commercial anti-tamper protection.
 *
 * Usage: node scripts/apply-fuses.js <path-to-KOVA-executable>
 */
const { flipFuses, FuseVersion, FuseV1Options } = require("@electron/fuses");

async function main() {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: node scripts/apply-fuses.js <path-to-packaged-KOVA-binary>");
    process.exit(1);
  }
  await flipFuses(target, {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableCookieEncryption]: true,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
  });
  console.log("KOVA Electron security fuses locked successfully:", target);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
