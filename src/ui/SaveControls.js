/**
 * Standalone local save controls.
 *
 * Browser integration:
 *   import { SaveControls } from './src/ui/SaveControls.js';
 *   SaveControls.mount(app.saveSystem, document.getElementById('save-controls'));
 *
 * No network or server API is used.
 */
export class SaveControls {
  static mount(saveSystem, container) {
    if (!saveSystem || !container) throw new Error('SaveControls.mount requires a save system and container.');
    container.innerHTML = '';
    container.className = `${container.className || ''} save-controls`.trim();

    const exportButton = document.createElement('button');
    exportButton.type = 'button';
    exportButton.textContent = 'Export Save';

    const importLabel = document.createElement('label');
    importLabel.className = 'save-controls-import';
    const importText = document.createElement('span');
    importText.textContent = 'Import Save';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    importLabel.append(importText, input);

    const status = document.createElement('output');
    status.className = 'save-controls-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    exportButton.addEventListener('click', () => {
      try {
        saveSystem.downloadSave();
        status.textContent = 'Save exported locally.';
      } catch (error) {
        status.textContent = `Export failed: ${error.message}`;
      }
    });

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        await saveSystem.importFile(file);
        status.textContent = saveSystem.lastError
          ? `Imported in this session; local save failed: ${saveSystem.lastError.message}`
          : 'Save imported and validated.';
      } catch (error) {
        status.textContent = `Import rejected: ${error.message}`;
      } finally {
        input.value = '';
      }
    });

    container.append(exportButton, importLabel, status);
    return {
      exportButton,
      importInput: input,
      status,
      destroy() {
        container.replaceChildren();
      }
    };
  }
}
