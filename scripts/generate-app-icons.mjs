// Export the existing brand vector; no network or new design assets.
import fs from 'node:fs/promises';
import sharp from 'sharp';
async function main() {
  const original = await fs.readFile('src/app/icon.svg', 'utf8');
  // Home-screen launchers apply their own masks; keep a full opaque background.
  const square = original.replace(' rx="16"', '');
  const png = size => sharp(Buffer.from(square)).resize(size, size).png().toBuffer();
  await fs.mkdir('public/icons', { recursive: true });
  for (const size of [192, 512]) await fs.writeFile(`public/icons/icon-${size}.png`, await png(size));
  const apple = await png(180);
  await fs.writeFile('src/app/apple-icon.png', apple);
  await fs.writeFile('public/apple-touch-icon.png', apple);
  const frames = await Promise.all([16, 32, 48].map(size => sharp(Buffer.from(original)).resize(size, size).png().toBuffer()));
  const header = Buffer.alloc(6 + 16 * frames.length); header.writeUInt16LE(1, 2); header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  frames.forEach((frame, i) => { const entry = 6 + i * 16, size = [16, 32, 48][i]; header[entry] = size; header[entry + 1] = size; header.writeUInt16LE(1, entry + 4); header.writeUInt16LE(32, entry + 6); header.writeUInt32LE(frame.length, entry + 8); header.writeUInt32LE(offset, entry + 12); offset += frame.length; });
  await fs.writeFile('src/app/favicon.ico', Buffer.concat([header, ...frames]));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
