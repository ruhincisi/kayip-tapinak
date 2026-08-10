import sharp from 'sharp';
import path from 'node:path';

const branding = path.join(process.cwd(), 'assets', 'branding');
const icon = path.join(branding, 'icon-master.png');
const store = path.join(branding, 'store-master.png');

await sharp(icon).resize(1024, 1024, { fit: 'cover' }).png().toFile(path.join(branding, 'icon.png'));
await sharp(icon).resize(1024, 1024, { fit: 'cover' }).png().toFile(path.join(branding, 'adaptive-icon.png'));
await sharp(icon)
  .resize(720, 720, { fit: 'contain' })
  .extend({ top: 438, bottom: 438, left: 282, right: 282, background: '#07130f' })
  .resize(1284, 2778)
  .png()
  .toFile(path.join(branding, 'splash.png'));
await sharp(store).resize(1024, 500, { fit: 'cover' }).jpeg({ quality: 92 }).toFile(path.join(branding, 'feature-graphic.jpg'));
await sharp(store).resize(1080, 1920, { fit: 'cover', position: 'right' }).jpeg({ quality: 90 }).toFile(path.join(branding, 'store-screenshot-01.jpg'));
await sharp(icon).resize(1080, 1920, { fit: 'cover' }).jpeg({ quality: 90 }).toFile(path.join(branding, 'store-screenshot-02.jpg'));

console.log('Store assets generated in assets/branding');
