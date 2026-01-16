import nodeHtmlToImage from 'node-html-to-image';

/**
 * Convierte HTML en una imagen PNG (Buffer).
 * @param html El string HTML a convertir.
 * @returns Buffer de la imagen PNG generada.
 */
export async function htmlToPngBuffer(html: string): Promise<Buffer> {
  const image = await nodeHtmlToImage({ html });
  // node-html-to-image retorna un array si hay varias imágenes, pero si solo hay una retorna el buffer directamente
  if (Array.isArray(image)) {
    return image[0] as Buffer;
  }
  return image as Buffer;
}
