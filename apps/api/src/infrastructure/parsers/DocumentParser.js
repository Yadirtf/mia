// infrastructure/parsers/DocumentParser.js
// Servicio para extraer texto de diferentes tipos de documentos

import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import * as cheerio from 'cheerio';
import axios from 'axios';
import fs from 'fs/promises';
import { logger } from '../../shared/logger/logger.js';

export class DocumentParser {
  /**
   * Extrae texto de un archivo PDF
   * @param {string} filePath
   * @returns {Promise<string>}
   */
  async parsePDF(filePath) {
    const buffer = await fs.readFile(filePath);
    const data = await pdfParse(buffer);
    return data.text;
  }

  /**
   * Extrae texto de un archivo DOCX
   * @param {string} filePath
   * @returns {Promise<string>}
   */
  async parseDOCX(filePath) {
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  /**
   * Extrae texto de una página web (scraping básico)
   * @param {string} url
   * @returns {Promise<string>}
   */
  async parseURL(url) {
    try {
      const response = await axios.get(url, {
        timeout: 15000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MIA-Bot/1.0)',
        },
      });

      const $ = cheerio.load(response.data);

      // Eliminar scripts, estilos y navegación
      $('script, style, nav, footer, header, [class*="menu"], [class*="sidebar"]').remove();

      // Extraer texto del contenido principal
      const text = $('body').text()
        .replace(/\s+/g, ' ')  // Normalizar espacios
        .replace(/\n\s*\n/g, '\n')  // Eliminar líneas vacías múltiples
        .trim();

      logger.info({ url, chars: text.length }, 'URL procesada');
      return text;

    } catch (error) {
      logger.error({ url, error: error.message }, 'Error al procesar URL');
      throw new Error(`No se pudo acceder a la URL: ${error.message}`);
    }
  }
}
