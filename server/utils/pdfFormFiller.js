const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const util = require('util');

const execFileAsync = util.promisify(execFile);
const NORMALIZED_COORDINATE_SCALE = 1000;
const MIN_FONT_SIZE = 6;

function parseJsonObject(text) {
  if (!text) {
    return null;
  }

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return null;
  }

  try {
    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    try {
      const cleaned = jsonMatch[0].replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(cleaned);
    } catch (parseError) {
      return null;
    }
  }
}

function normalizeFieldName(value, fallback) {
  const normalized = String(value || fallback || 'field')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return normalized || fallback || 'field';
}

function normalizeFieldType(value) {
  const type = String(value || 'text').toLowerCase();

  if (type.includes('check')) return 'checkbox';
  if (type.includes('multi') || type.includes('textarea')) return 'multiline';
  if (type.includes('date')) return 'date';

  return 'text';
}

function normalizeBBox(bbox) {
  if (!bbox || typeof bbox !== 'object') {
    return null;
  }

  const normalized = {
    x: Number(bbox.x),
    y: Number(bbox.y),
    width: Number(bbox.width),
    height: Number(bbox.height),
  };

  if (Object.values(normalized).some(Number.isNaN)) {
    return null;
  }

  return {
    x: Math.max(0, Math.min(NORMALIZED_COORDINATE_SCALE, normalized.x)),
    y: Math.max(0, Math.min(NORMALIZED_COORDINATE_SCALE, normalized.y)),
    width: Math.max(0, Math.min(NORMALIZED_COORDINATE_SCALE, normalized.width)),
    height: Math.max(0, Math.min(NORMALIZED_COORDINATE_SCALE, normalized.height)),
  };
}

function dedupeDetectedFields(fields) {
  const seen = new Map();

  return fields.reduce((acc, field, index) => {
    const baseName = field.name || `field_${index + 1}`;
    const key = `${field.page}:${baseName}`;
    const count = seen.get(key) || 0;
    seen.set(key, count + 1);

    acc.push({
      ...field,
      name: count === 0 ? baseName : `${baseName}_${count + 1}`,
    });

    return acc;
  }, []);
}

async function commandExists(command, args = ['-v']) {
  try {
    await execFileAsync(command, args);
    return true;
  } catch (error) {
    return false;
  }
}

async function renderPdfPageToImage(pdfPath, pageNumber, outputDir) {
  const baseName = path.join(outputDir, `page-${pageNumber}`);
  const pngPath = `${baseName}.png`;

  if (await commandExists('pdftoppm')) {
    await execFileAsync('pdftoppm', [
      '-png',
      '-f', String(pageNumber),
      '-l', String(pageNumber),
      '-singlefile',
      pdfPath,
      baseName,
    ]);

    return pngPath;
  }

  if (await commandExists('magick', ['-version'])) {
    await execFileAsync('magick', [
      '-density', '180',
      `${pdfPath}[${pageNumber - 1}]`,
      '-quality', '100',
      pngPath,
    ]);

    return pngPath;
  }

  if (process.platform === 'darwin' && pageNumber === 1 && await commandExists('sips', ['-h'])) {
    await execFileAsync('sips', [
      '-s', 'format', 'png',
      pdfPath,
      '--out', pngPath,
    ]);

    return pngPath;
  }

  throw new Error('No PDF page renderer available. Install poppler (pdftoppm) or ImageMagick.');
}

async function detectFieldsOnPage(imagePath, pageNumber, model) {
  const imageBytes = fs.readFileSync(imagePath);
  const prompt = `You are detecting user-fillable areas on a static PDF form page.

Find ONLY places where a user is expected to type, write, select, or check something.
Include:
- single-line text fields
- date fields
- multi-line text areas
- checkboxes or tick boxes

Ignore:
- headings
- printed instructions
- already-filled text
- decorative lines or table cells that are not input areas

Return ONLY valid JSON with this exact structure:
{
  "fields": [
    {
      "name": "snake_case_field_name",
      "label": "Visible label near the field",
      "type": "text|date|multiline|checkbox",
      "page": ${pageNumber},
      "bbox": { "x": 0, "y": 0, "width": 0, "height": 0 },
      "confidence": 0.0,
      "instructions": "short note about what belongs in the field"
    }
  ]
}

Coordinate rules:
- Use top-left origin.
- Normalize all bbox values to a 0-1000 scale relative to the full page image.
- Use one field per distinct input area.
- For checkbox groups, return each checkbox as a separate field when labels differ.
- Prefer concise but meaningful labels and names.`;

  const result = await model.generateContent([
    {
      inlineData: {
        data: imageBytes.toString('base64'),
        mimeType: 'image/png',
      }
    },
    prompt,
  ]);

  const parsed = parseJsonObject(result.response.text()) || {};
  const fields = Array.isArray(parsed.fields) ? parsed.fields : [];

  return fields
    .map((field, index) => {
      const bbox = normalizeBBox(field.bbox);
      if (!bbox) {
        return null;
      }

      const label = String(field.label || field.name || `Field ${index + 1}`).trim();
      return {
        name: normalizeFieldName(field.name || label, `field_${pageNumber}_${index + 1}`),
        label,
        type: normalizeFieldType(field.type),
        page: pageNumber,
        bbox,
        confidence: Number(field.confidence) || 0,
        instructions: String(field.instructions || '').trim(),
        value: '',
        source: 'overlay',
      };
    })
    .filter(Boolean);
}

async function detectStaticPDFFields(pdfPath, model) {
  const cachePath = `${pdfPath}.overlay-fields.json`;

  try {
    if (fs.existsSync(cachePath)) {
      return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    }
  } catch (error) {
    console.warn('Unable to read overlay field cache:', error.message);
  }

  const existingPdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(existingPdfBytes);
  const pageCount = pdfDoc.getPageCount();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-doc-overlay-'));

  try {
    const detectedFields = [];

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const imagePath = await renderPdfPageToImage(pdfPath, pageNumber, tempDir);
      const pageFields = await detectFieldsOnPage(imagePath, pageNumber, model);
      detectedFields.push(...pageFields);
    }

    const normalizedFields = dedupeDetectedFields(detectedFields);
    fs.writeFileSync(cachePath, JSON.stringify(normalizedFields, null, 2));
    return normalizedFields;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function truthyValue(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;

  const normalized = String(value || '').trim().toLowerCase();
  return ['true', 'yes', 'y', '1', 'checked', 'x'].includes(normalized);
}

function toPdfRect(page, bbox) {
  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();
  const x = (bbox.x / NORMALIZED_COORDINATE_SCALE) * pageWidth;
  const width = (bbox.width / NORMALIZED_COORDINATE_SCALE) * pageWidth;
  const height = (bbox.height / NORMALIZED_COORDINATE_SCALE) * pageHeight;
  const top = (bbox.y / NORMALIZED_COORDINATE_SCALE) * pageHeight;
  const y = pageHeight - top - height;

  return {
    x,
    y,
    width,
    height,
  };
}

function fitTextSize(font, text, maxWidth, maxHeight, preferredSize) {
  let size = Math.min(preferredSize, maxHeight);

  while (size > MIN_FONT_SIZE && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 0.5;
  }

  return Math.max(MIN_FONT_SIZE, size);
}

function wrapText(font, text, fontSize, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [''];
  }

  const lines = [];
  let currentLine = words[0];

  for (let index = 1; index < words.length; index += 1) {
    const candidate = `${currentLine} ${words[index]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
    } else {
      lines.push(currentLine);
      currentLine = words[index];
    }
  }

  lines.push(currentLine);
  return lines;
}

function drawTextField(page, font, field, value) {
  const rect = toPdfRect(page, field.bbox);
  const paddingX = Math.max(2, rect.width * 0.03);
  const paddingY = Math.max(1, rect.height * 0.15);
  const maxWidth = Math.max(10, rect.width - paddingX * 2);
  const maxHeight = Math.max(10, rect.height - paddingY * 2);
  const text = String(value || '').trim();

  if (!text) {
    return;
  }

  if (field.type === 'multiline') {
    let fontSize = Math.min(12, maxHeight / 3);
    let lines = wrapText(font, text, fontSize, maxWidth);
    let lineHeight = fontSize * 1.2;

    while (fontSize > MIN_FONT_SIZE && lines.length * lineHeight > maxHeight) {
      fontSize -= 0.5;
      lines = wrapText(font, text, fontSize, maxWidth);
      lineHeight = fontSize * 1.2;
    }

    let currentY = rect.y + rect.height - paddingY - fontSize;
    lines.forEach((line) => {
      page.drawText(line, {
        x: rect.x + paddingX,
        y: currentY,
        size: fontSize,
        font,
        color: rgb(0.08, 0.08, 0.08),
      });
      currentY -= lineHeight;
    });
    return;
  }

  const preferredSize = Math.min(13, maxHeight * 0.75);
  const fontSize = fitTextSize(font, text, maxWidth, maxHeight, preferredSize);
  const textHeight = fontSize;
  const drawY = rect.y + Math.max(paddingY, (rect.height - textHeight) / 2);

  page.drawText(text, {
    x: rect.x + paddingX,
    y: drawY,
    size: fontSize,
    font,
    color: rgb(0.08, 0.08, 0.08),
  });
}

function drawCheckbox(page, font, field, value) {
  if (!truthyValue(value)) {
    return;
  }

  const rect = toPdfRect(page, field.bbox);
  const mark = 'X';
  const size = Math.max(MIN_FONT_SIZE, Math.min(rect.width, rect.height) * 0.9);
  const textWidth = font.widthOfTextAtSize(mark, size);

  page.drawText(mark, {
    x: rect.x + (rect.width - textWidth) / 2,
    y: rect.y + Math.max(0, (rect.height - size) / 2),
    size,
    font,
    color: rgb(0.08, 0.08, 0.08),
  });
}

async function fillPDFOverlay(pdfPath, formData, outputPath, overlayFields) {
  const existingPdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(existingPdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const checkboxFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  overlayFields.forEach((field) => {
    const page = pages[(field.page || 1) - 1];
    if (!page) {
      return;
    }

    const fieldValue = formData[field.name];
    if (fieldValue === undefined || fieldValue === null || fieldValue === '') {
      return;
    }

    if (field.type === 'checkbox') {
      drawCheckbox(page, checkboxFont, field, fieldValue);
    } else {
      drawTextField(page, font, field, fieldValue);
    }
  });

  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, pdfBytes);
  return outputPath;
}

/**
 * Fill PDF form fields with provided data
 * @param {string} pdfPath - Path to the PDF file
 * @param {Object} formData - Object with field names as keys and values
 * @param {string} outputPath - Path to save the filled PDF
 * @returns {Promise<string>} Path to the filled PDF
 */
async function fillPDFForm(pdfPath, formData, outputPath, options = {}) {
  try {
    if (Array.isArray(options.fields) && options.fields.some((field) => field.source === 'overlay')) {
      return await fillPDFOverlay(pdfPath, formData, outputPath, options.fields);
    }

    const existingPdfBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(existingPdfBytes);
    
    const form = pdfDoc.getForm();
    const fields = form.getFields();
    
    // Fill form fields
    fields.forEach(field => {
      const fieldName = field.getName();
      if (formData[fieldName] !== undefined) {
        const fieldType = field.constructor.name;
        
        try {
          if (fieldType === 'PDFTextField') {
            form.getTextField(fieldName).setText(String(formData[fieldName]));
          } else if (fieldType === 'PDFCheckBox') {
            form.getCheckBox(fieldName).check(formData[fieldName] === true || formData[fieldName] === 'true');
          } else if (fieldType === 'PDFDropdown') {
            form.getDropdown(fieldName).select(String(formData[fieldName]));
          } else if (fieldType === 'PDFRadioGroup') {
            form.getRadioGroup(fieldName).select(String(formData[fieldName]));
          }
        } catch (error) {
          console.warn(`Failed to fill field ${fieldName}:`, error.message);
        }
      }
    });
    
    // Save the filled PDF
    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync(outputPath, pdfBytes);
    
    return outputPath;
  } catch (error) {
    throw new Error(`Error filling PDF form: ${error.message}`);
  }
}

/**
 * Get list of form fields from a PDF
 * @param {string} pdfPath - Path to the PDF file
 * @returns {Promise<Array>} Array of form field objects
 */
async function getPDFFormFields(pdfPath, options = {}) {
  try {
    const existingPdfBytes = fs.readFileSync(pdfPath);
    const pdfDoc = await PDFDocument.load(existingPdfBytes);
    
    const form = pdfDoc.getForm();
    const fields = form.getFields();
    
    const formFields = fields.map(field => {
      const fieldName = field.getName();
      const fieldType = field.constructor.name;
      
      let fieldInfo = {
        name: fieldName,
        type: fieldType.replace('PDF', '').toLowerCase(),
      };
      
      try {
        if (fieldType === 'PDFTextField') {
          const textField = form.getTextField(fieldName);
          fieldInfo.value = textField.getText();
          fieldInfo.maxLength = textField.getMaxLength();
        } else if (fieldType === 'PDFCheckBox') {
          const checkBox = form.getCheckBox(fieldName);
          fieldInfo.value = checkBox.isChecked();
        } else if (fieldType === 'PDFDropdown') {
          const dropdown = form.getDropdown(fieldName);
          fieldInfo.value = dropdown.getSelected();
          fieldInfo.options = dropdown.getOptions();
        } else if (fieldType === 'PDFRadioGroup') {
          const radioGroup = form.getRadioGroup(fieldName);
          fieldInfo.value = radioGroup.getSelected();
          fieldInfo.options = radioGroup.getOptions();
        }
      } catch (error) {
        console.warn(`Error getting field info for ${fieldName}:`, error.message);
      }
      
      return fieldInfo;
    });

    if (formFields.length > 0) {
      return formFields.map((field) => ({
        ...field,
        source: 'acro',
      }));
    }

    if (options.detectStatic && options.model) {
      return await detectStaticPDFFields(pdfPath, options.model);
    }

    return formFields;
  } catch (error) {
    throw new Error(`Error reading PDF form fields: ${error.message}`);
  }
}

module.exports = {
  fillPDFForm,
  getPDFFormFields,
  detectStaticPDFFields,
};
