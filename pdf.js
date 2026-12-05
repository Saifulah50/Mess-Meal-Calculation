/* One-click PDF: pages are drawn on canvas (so Bangla text also works) and packed into a PDF file. */
(function () {
  const W = 1240, H = 1754, M = 70, FONT = 'system-ui, "Segoe UI", Roboto, "Noto Sans Bengali", sans-serif';
  function build(rep) {
    const pages = []; let c, y;
    const page = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle'; pages.push(cv); y = M; };
    const need = h => { if (y + h > H - 110) page(); };
    const text = (s, x, yy, size = 21, bold, align = 'left', color = '#17212b') => { c.font = `${bold ? 700 : 400} ${size}px ${FONT}`; c.textAlign = align; c.fillStyle = color; c.fillText(s, x, yy); };
    const fit = (s, w) => { s = String(s); if (c.measureText(s).width <= w) return s; while (s && c.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
    function table(title, head, widths, rows, foot) {
      const total = widths.reduce((a, b) => a + b), k = (W - 2 * M) / total, w = widths.map(v => v * k), h = 38;
      const line = (cells, bg, bold) => {
        let x = M; if (bg) { c.fillStyle = bg; c.fillRect(M, y, W - 2 * M, h); }
        cells.forEach((v, i) => { c.font = `${bold ? 700 : 400} 19px ${FONT}`; const right = /^-?[\d.]+$/.test(v); text(fit(v, w[i] - 16), right ? x + w[i] - 8 : x + 8, y + h / 2, 19, bold, right ? 'right' : 'left'); c.strokeStyle = '#c9d1d9'; c.strokeRect(x, y, w[i], h); x += w[i]; });
        y += h;
      };
      need(h * 3 + 50); text(title, M, y + 18, 25, true); y += 46; line(head, '#d9ebe6', true);
      rows.forEach(r => { if (y + h > H - 110) { page(); text(title + ' (continued)', M, y + 18, 25, true); y += 46; line(head, '#d9ebe6', true); } line(r.map(String)); });
      if (foot) { need(h); line(foot.map(String), '#eef1f4', true); }
      y += 28;
    }
    page(); rep({ table, text: (s, size, bold, color) => { need(size + 18); text(s, M, y + size / 2, size, bold, 'left', color); y += size + 18; }, gap: n => y += n });
    pages.forEach((cv, i) => { c = cv.getContext('2d'); c.textBaseline = 'middle'; text('Design & Developed by Md. Saiful Islam', M, H - 55, 17, false, 'left', '#5b6773'); text(`Page ${i + 1} of ${pages.length}`, W - M, H - 55, 17, false, 'right', '#5b6773'); });
    return pack(pages);
  }
  function pack(pages) {
    const enc = new TextEncoder(), parts = [], off = []; let len = 0;
    const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
    const obj = (n, body, bin) => { off[n] = len; put(`${n} 0 obj\n${body}\n`); if (bin) { put('stream\n'); put(bin); put('\nendstream\n'); } put('endobj\n'); };
    put('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    pages.forEach((cv, i) => {
      const n = 3 + i * 3, jpg = Uint8Array.from(atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), ch => ch.charCodeAt(0)), cmd = 'q 595 0 0 842 0 0 cm /I Do Q';
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
      obj(n + 1, `<< /Length ${cmd.length} >>`, enc.encode(cmd));
      obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
    });
    const x = len, count = 3 + pages.length * 3;
    put(`xref\n0 ${count}\n0000000000 65535 f \n`); for (let i = 1; i < count; i++) put(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  window.PDF = { build };
})();
