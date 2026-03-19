const fs = require('fs');

/**
 * Extract structured data from document using Gemini AI
 * Based on qomplement's extraction approach
 */
async function extractStructuredData(filePath, fileType, genAI, model) {
  try {
    let fileData;
    let mimeType = fileType;
    
    if (fileType === 'application/pdf') {
      fileData = fs.readFileSync(filePath);
    } else {
      // For other formats, read as buffer
      fileData = fs.readFileSync(filePath);
    }

    const base64Data = fileData.toString('base64');

    const prompt = `Extract structured data from this document. Return a JSON object with the following structure:

{
  "text": "Full extracted text content",
  "entities": [
    {
      "type": "person|company|date|amount|address|id|email|phone",
      "value": "extracted value",
      "label": "human readable label"
    }
  ],
  "tables": [
    {
      "title": "Table title or caption",
      "headers": ["Column1", "Column2", ...],
      "rows": [
        ["Row1Col1", "Row1Col2", ...],
        ["Row2Col1", "Row2Col2", ...]
      ]
    }
  ],
  "keyValuePairs": [
    {
      "key": "Field name",
      "value": "Field value"
    }
  ]
}

Focus on extracting:
- Names, dates, amounts, addresses, IDs, emails, phone numbers
- All tables with proper structure
- Key-value pairs (like invoice numbers, dates, totals, etc.)
- Any structured data that could be mapped to forms or spreadsheets

Return ONLY valid JSON, no additional text.`;

    const result = await model.generateContent([
      {
        inlineData: {
          data: base64Data,
          mimeType: mimeType
        }
      },
      prompt
    ]);

    const responseText = result.response.text();
    
    // Try to extract JSON from response
    let jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (e) {
        // If parsing fails, try to clean the JSON
        let cleaned = jsonMatch[0].replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        return JSON.parse(cleaned);
      }
    }

    // Fallback: return raw text
    return {
      text: responseText,
      entities: [],
      tables: [],
      keyValuePairs: []
    };
  } catch (error) {
    throw new Error(`Error extracting structured data: ${error.message}`);
  }
}

/**
 * Convert extracted data to Excel format
 */
function convertToExcelFormat(extractedData) {
  const rows = [];
  
  // Add key-value pairs as rows
  if (extractedData.keyValuePairs && extractedData.keyValuePairs.length > 0) {
    rows.push(['Key', 'Value']);
    extractedData.keyValuePairs.forEach(kv => {
      rows.push([kv.key, kv.value]);
    });
  }
  
  // Add tables
  if (extractedData.tables && extractedData.tables.length > 0) {
    extractedData.tables.forEach((table, idx) => {
      if (idx > 0) rows.push([]); // Empty row between tables
      if (table.title) rows.push([table.title]);
      if (table.headers) rows.push(table.headers);
      if (table.rows) {
        table.rows.forEach(row => rows.push(row));
      }
    });
  }
  
  return rows;
}

module.exports = {
  extractStructuredData,
  convertToExcelFormat
};
