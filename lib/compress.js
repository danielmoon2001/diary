export const MAX_INPUT_BYTES = 32000000;
const TARGET_BYTES = 800000;

function encode(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Cannot encode photo')), type, quality);
  });
}

// Decode one photo at a time. The browser applies the camera's EXIF orientation.
export async function compressPhoto(file) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    image.src = url;
    await image.decode();
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    let scale = Math.min(1, 2048 / longest);
    let type = 'image/webp';
    for (let pass = 0; pass < 6; pass++) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      if (type === 'image/jpeg') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      let blob = await encode(canvas, type, 0.88);
      // Browsers without a WebP encoder return PNG instead.
      if (blob.type !== type) {
        if (type === 'image/jpeg') break;
        type = 'image/jpeg';
        continue;
      }
      if (blob.size > TARGET_BYTES) blob = await encode(canvas, type, 0.85);
      if (blob.size <= TARGET_BYTES) {
        return new File([blob], type === 'image/webp' ? 'photo.webp' : 'photo.jpg', { type });
      }
      scale *= Math.min(0.9, Math.sqrt(TARGET_BYTES / blob.size) * 0.95);
    }
    throw new Error('Cannot compress photo');
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
