/**
 * Gera Content-Disposition seguro (RFC 5987) para download individual.
 * `filename` contém apenas ASCII imprimível; `filename*` preserva UTF-8.
 */
export function buildContentDisposition(title: string): string {
  const normalized = title.normalize('NFC') || 'imagem';
  const asciiFallback =
    normalized
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\x20-\x7E]/g, '_')
      .replace(/["\\]/g, '_')
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .trim() || 'imagem';

  const encoded = encodeURIComponent(normalized).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}
