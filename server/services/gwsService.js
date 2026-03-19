const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

class GWSService {
  /**
   * Get a Google Doc by ID
   * @param {string} documentId - Google Doc ID
   * @returns {Promise<Object>} Document data
   */
  async getDocument(documentId) {
    try {
      const command = `gws docs documents get --params '{"documentId": "${documentId}"}'`;
      const { stdout } = await execPromise(command);
      return JSON.parse(stdout);
    } catch (error) {
      throw new Error(`Failed to get document from Google Docs: ${error.message}`);
    }
  }

  /**
   * Create a new Google Doc
   * @param {string} title - Document title
   * @returns {Promise<Object>} Created document data
   */
  async createDocument(title) {
    try {
      const command = `gws docs documents create --params '{"title": "${title}"}'`;
      const { stdout } = await execPromise(command);
      return JSON.parse(stdout);
    } catch (error) {
      throw new Error(`Failed to create Google Doc: ${error.message}`);
    }
  }

  /**
   * Update a Google Doc with content
   * @param {string} documentId - Google Doc ID
   * @param {string} content - Content to insert
   * @returns {Promise<Object>} Update result
   */
  async updateDocument(documentId, content) {
    try {
      const requests = [{
        insertText: {
          location: {
            index: 1
          },
          text: content
        }
      }];

      const command = `gws docs documents batchUpdate --params '{"documentId": "${documentId}", "requests": ${JSON.stringify(requests)}}'`;
      const { stdout } = await execPromise(command);
      return JSON.parse(stdout);
    } catch (error) {
      throw new Error(`Failed to update Google Doc: ${error.message}`);
    }
  }

  /**
   * List files from Google Drive
   * @param {string} query - Search query (optional)
   * @returns {Promise<Array>} List of files
   */
  async listFiles(query = '') {
    try {
      let command = 'gws drive files list';
      if (query) {
        command += ` --params '{"q": "${query}"}'`;
      }
      const { stdout } = await execPromise(command);
      return JSON.parse(stdout);
    } catch (error) {
      throw new Error(`Failed to list files from Google Drive: ${error.message}`);
    }
  }

  /**
   * Get file content from Google Drive
   * @param {string} fileId - Google Drive file ID
   * @returns {Promise<Object>} File data
   */
  async getFile(fileId) {
    try {
      const command = `gws drive files get --params '{"fileId": "${fileId}"}'`;
      const { stdout } = await execPromise(command);
      return JSON.parse(stdout);
    } catch (error) {
      throw new Error(`Failed to get file from Google Drive: ${error.message}`);
    }
  }

  /**
   * Export Google Doc as PDF or other format
   * @param {string} documentId - Google Doc ID
   * @param {string} mimeType - Export format (e.g., 'application/pdf')
   * @returns {Promise<Buffer>} File buffer
   */
  async exportDocument(documentId, mimeType = 'application/pdf') {
    try {
      const command = `gws drive files export --params '{"fileId": "${documentId}", "mimeType": "${mimeType}"}'`;
      const { stdout } = await execPromise(command);
      return Buffer.from(stdout, 'base64');
    } catch (error) {
      throw new Error(`Failed to export document: ${error.message}`);
    }
  }
}

module.exports = new GWSService();
