import sharp from 'sharp'

const iconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#100d1c"/>
  <path d="M274 470c-8 10-24 4-24-8V342c0-16-13-29-29-29H154c-11 0-17-12-11-21l88-123c13-18 0-43-22-43H84c-11 0-17-12-11-21L181 42c3-4 7-6 11-6h158c11 0 17 12 11 21l-88 123c-13 18 0 43 22 43h73c11 0 17 13 10 22L274 470z" fill="#863bff"/>
</svg>`

await sharp(Buffer.from(iconSvg)).resize(192, 192).png().toFile('public/icon-192.png')
await sharp(Buffer.from(iconSvg)).resize(512, 512).png().toFile('public/icon-512.png')
await sharp(Buffer.from(iconSvg)).resize(180, 180).png().toFile('public/apple-touch-icon.png')
