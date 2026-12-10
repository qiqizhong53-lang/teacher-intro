// 通用工具函数

/**
 * data URL → Blob URL
 * 部分浏览器对 data URL 绘制到 canvas 会强制标记 taint，
 * 而 Blob URL（blob:http://...）与页面同源、不会污染 canvas。
 */
function dataURLToBlobURL(dataURL) {
  const [meta, b64] = dataURL.split(',');
  const mime = (meta.match(/:(.*?);/) || [])[1] || 'application/octet-stream';
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const blob = new Blob([u8], { type: mime });
  return URL.createObjectURL(blob);
}

/**
 * 加载图片，返回 Promise<Image>
 * 所有素材都同源（assets/* 或 blob:/data: URL），不需要 crossOrigin。
 */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败: ' + (typeof src === 'string' ? src.slice(0, 80) : src)));
    img.src = src;
  });
}

/**
 * 将文本按最大宽度折行
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]} 每行文本数组
 */
const PUNCTUATION = new Set(["，", "。", "！", "？", "、", "；", "：", "\"", "\"", "'", "'", "（", "）", "【", "】", "《", "》", "…", "—"]);

function wrapText(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split('\n');
  const lines = [];
  for (const paragraph of paragraphs) {
    const chars = paragraph.split('');
    let line = '';
    for (const char of chars) {
      const test = line + char;
      const metrics = ctx.measureText(test);
      if (metrics.width > maxWidth && line) {
        // 避免把标点符号单独留在下一行：如果当前字符是标点，把它和前一个字一起放到上一行
        if (PUNCTUATION.has(char) && line.length > 1) {
          const lastChar = line.slice(-1);
          lines.push(line.slice(0, -1));
          line = lastChar + char;
        } else {
          lines.push(line);
          line = char;
        }
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * 在 Canvas 上绘制自动折行的文本
 */
function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const lines = wrapText(ctx, text, maxWidth);
  lines.forEach((line, i) => {
    ctx.fillText(line, x, y + i * lineHeight);
  });
  return lines.length;
}

/**
 * 触发文件下载
 */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 延迟回收 Object URL，避免浏览器还没开始下载就被取消
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
