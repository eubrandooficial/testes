/**
 * PESTINHA v2 - Leitor de Documentos (TXT, PDF, DOCX) & OCR Local (Tesseract)
 */
const LuxSources = {
  // Leitura de texto puro ou Markdown
  readTextFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = e => reject(e);
      reader.readAsText(file);
    });
  },

  // Leitura de PDF via Mozilla PDF.js
  async readPdfFile(file) {
    if (!window.pdfjsLib) throw new Error('PDF.js não foi carregado ainda.');
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map(item => item.str);
      fullText += `\n--- Página ${i} ---\n` + strings.join(' ');
    }
    return fullText.trim();
  },

  // Leitura de DOCX usando JSZip (extrai word/document.xml)
  async readDocxFile(file) {
    if (!window.JSZip) throw new Error('JSZip não disponível.');
    const zip = await JSZip.loadAsync(file);
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) throw new Error('Arquivo DOCX inválido.');
    const xmlContent = await xmlFile.async('text');
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlContent, 'application/xml');
    const texts = Array.from(doc.getElementsByTagName('w:t')).map(n => n.textContent);
    return texts.join(' ');
  },

  // OCR em imagens locais via Tesseract.js
  async ocrImage(file, onProgress) {
    if (!window.Tesseract) throw new Error('Tesseract OCR não carregado.');
    const { data: { text } } = await Tesseract.recognize(file, 'por', {
      logger: m => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(m.progress);
        }
      }
    });
    return text;
  }
};
window.LuxSources = LuxSources;