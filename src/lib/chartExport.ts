/**
 * Triggers a client-side file download safely without external calls.
 */
export function downloadBlobFile(content: string | Blob, filename: string, mimeType: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports a chart container (Recharts SVG or Calendar Heatmap grid) to a PNG image.
 */
export async function exportChartElementToPng(
  container: HTMLElement,
  title: string,
  filename: string,
  isDark: boolean
): Promise<boolean> {
  const svg = container.querySelector('svg.recharts-surface') ?? container.querySelector('svg');
  const bg = isDark ? '#0F172A' : '#FFFFFF';
  const ink = isDark ? '#F1F5F9' : '#0F172A';

  if (svg) {
    const clone = svg.cloneNode(true) as SVGElement;
    const rect = svg.getBoundingClientRect();
    const width = Math.max(640, Math.round(rect.width));
    const height = Math.max(360, Math.round(rect.height));

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(clone);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to render chart SVG'));
        el.src = url;
      });

      const scale = 2;
      const padding = 32;
      const headerHeight = 44;
      const canvas = document.createElement('canvas');
      canvas.width = (width + padding * 2) * scale;
      canvas.height = (height + padding * 2 + headerHeight) * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;

      ctx.scale(scale, scale);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width + padding * 2, height + padding * 2 + headerHeight);

      ctx.fillStyle = ink;
      ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(title, padding, padding + 20);

      ctx.drawImage(img, padding, padding + headerHeight, width, height);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (!pngBlob) return false;
      downloadBlobFile(pngBlob, filename, 'image/png');
      return true;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return false;
}
