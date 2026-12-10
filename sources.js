/** PESTINHA - Leitura de Documentos (TXT, PDF, DOCX) e Compreensao Visual de Imagens */
const LuxSources = {
  async get(url, ms = 20000) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
    try { const r = await fetch(url, { signal: ctrl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
    finally { clearTimeout(t); }
  },

  youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/);
    return m ? m[1] : null;
  },

  async page(url) {
    const txt = await (await this.get('https://r.jina.ai/' + url)).text();
    const title = (txt.match(/^Title:\s*(.+)$/m) || [])[1] || url;
    const body = txt.replace(/^(Title|URL Source|Published Time|Markdown Content):.*$/gm, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_>`|]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return { title, text: body.slice(0, 50000), url };
  },

  async readPdf(file) {
    if (!window.pdfjsLib) throw new Error('Biblioteca PDF nao disponivel.');
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let full = '';
    for (let i = 1; i <= Math.min(pdf.numPages, 40); i++) {
      const page = await pdf.getPage(i);
      const c = await page.getTextContent();
      full += ` [Pagina ${i}] ` + c.items.map(it => it.str).join(' ');
    }
    return full.trim();
  },

  async readDocx(file) {
    if (!window.JSZip) throw new Error('Biblioteca JSZip nao disponivel.');
    const zip = await JSZip.loadAsync(file);
    const doc = zip.file('word/document.xml');
    if (!doc) throw new Error('Arquivo DOCX corrompido.');
    const xml = await doc.async('text');
    const dom = new DOMParser().parseFromString(xml, 'application/xml');
    return Array.from(dom.getElementsByTagName('w:t')).map(n => n.textContent).join(' ');
  },

  /** Analise do conteudo de imagens: dados visuais e OCR */
  async understandImage(file, onProgress) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = async e => {
        const img = new Image();
        img.onerror = reject;
        img.onload = async () => {
          // Amostragem de propriedades visuais via canvas
          const cv = document.createElement('canvas');
          const maxDim = 800;
          let w = img.naturalWidth, h = img.naturalHeight;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const px = ctx.getImageData(0, 0, w, h).data;

          let rSum = 0, gSum = 0, bSum = 0;
          for (let i = 0; i < px.length; i += 4) {
            rSum += px[i]; gSum += px[i + 1]; bSum += px[i + 2];
          }
          const totalPx = px.length / 4;
          const rAvg = Math.round(rSum / totalPx);
          const gAvg = Math.round(gSum / totalPx);
          const bAvg = Math.round(bSum / totalPx);
          const brightness = Math.round((rAvg * 299 + gAvg * 587 + bAvg * 114) / 1000);

          let colorTone = 'neutro balanceado';
          if (rAvg > gAvg + 25 && rAvg > bAvg + 25) colorTone = 'predominancia de tons quentes e avermelhados';
          else if (bAvg > rAvg + 25 && bAvg > gAvg + 25) colorTone = 'predominancia de tons frios e azulados';
          else if (gAvg > rAvg + 25 && gAvg > bAvg + 25) colorTone = 'predominancia de verde natural';

          const format = w > h * 1.2 ? 'paisagem horizontal' : h > w * 1.2 ? 'retrato vertical' : 'enquadramento quadrado';
          const lightDesc = brightness > 180 ? 'cena bem clara e iluminada' : brightness < 70 ? 'cena escura com baixa luz' : 'iluminacao moderada';

          // Executa OCR local se o Tesseract estiver carregado
          let textDetected = '';
          if (window.Tesseract) {
            try {
              const res = await Tesseract.recognize(cv, 'por', {
                logger: m => { if (m.status === 'recognizing text' && onProgress) onProgress(m.progress); }
              });
              textDetected = (res.data?.text || '').trim();
            } catch (err) {
              console.warn('OCR offline indisponivel:', err);
            }
          }

          resolve({
            width: img.naturalWidth,
            height: img.naturalHeight,
            format,
            colorTone,
            lightDesc,
            textDetected,
            isDocument: textDetected.length > 80 || (brightness > 200 && Math.abs(rAvg - gAvg) < 15)
          });
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }
};
window.LuxSources = LuxSources;