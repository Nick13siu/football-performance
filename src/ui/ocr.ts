/**
 * Texterkennung (OCR) für Rezeptfotos mit Tesseract, komplett auf dem Gerät: Das Foto verlässt das iPhone nicht.
 * Beim ersten Mal lädt die App einmalig ca. 10–15 MB (Erkennung + deutsche Sprachdaten) von der eigenen Seite.
 */
export async function recognizeText(image: string | File, onProgress?: (p: number, status: string) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const base = new URL('ocr/', document.baseURI).href;
  const worker = await createWorker('deu', 1, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    gzip: true,
    logger: (m: { status: string; progress: number }) => onProgress?.(m.progress, m.status),
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
