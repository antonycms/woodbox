import type { WoodboxApi } from '@shared/types/api';
import type { Environment } from 'monaco-editor';

declare global {
  interface Window {
    // Includes typed MCP status, AI chat images and activity, import/export progress, updates, guided row changes and offline/initial table filters.
    api: WoodboxApi;
    shiftPressed?: boolean;
    ctrlPressed?: boolean;
    metaPressed?: boolean;
    MonacoEnvironment?: Environment;
  }
}
