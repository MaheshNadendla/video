// Shrinks an image to a 16:9 course thumbnail and returns it as a data URL.
export const toThumbnail = async (file, width = 960, height = 540) => {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG or WebP).');

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image couldn't be read. Try a JPG or PNG.");
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const w = bitmap.width * scale;
  const h = bitmap.height * scale;
  canvas.getContext('2d').drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
};
