import type { WoodboxApi } from '@shared/types/api';
import type { IAIProviderPublic, IAIChat, IAIChatRequest, IAIChatResponse, IAIToolActivity } from '@shared/types/ai';

export interface IAIStore {
  initialize(): Promise<void>;
  aiProviders: IAIProviderPublic[];
  aiChats: IAIChat[];
  addAIProvider: WoodboxApi['aiProviders']['add'];
  editAIProvider: WoodboxApi['aiProviders']['edit'];
  removeAIProvider: WoodboxApi['aiProviders']['remove'];
  addAIChat: WoodboxApi['aiChats']['add'];
  editAIChat: WoodboxApi['aiChats']['edit'];
  removeAIChat: WoodboxApi['aiChats']['remove'];
  appendAIChatMessages: WoodboxApi['aiChats']['appendMessages'];
  getMcpSettings: WoodboxApi['mcp']['getSettings'];
  getMcpStatus: WoodboxApi['mcp']['getStatus'];
  onMcpStatusChanged: WoodboxApi['mcp']['onStatusChanged'];
  startMcp: WoodboxApi['mcp']['start'];
  stopMcp: WoodboxApi['mcp']['stop'];
  getMcpAccess: WoodboxApi['mcp']['getAccess'];
  updateMcpAccess: WoodboxApi['mcp']['updateAccess'];
  testAIProvider: WoodboxApi['aiProviders']['test'];
  readAIChatImage: WoodboxApi['aiChats']['readImage'];
  sendAIChatMessage: (data: IAIChatRequest, onActivity?: (activity: IAIToolActivity) => void) => Promise<IAIChatResponse>;
  cancelAIChatMessage: WoodboxApi['aiChats']['cancelMessage'];
  getCodexChatGPTAccount: WoodboxApi['codex']['getAccount'];
  startCodexChatGPTLogin: WoodboxApi['codex']['startLogin'];
  logoutCodexChatGPT: WoodboxApi['codex']['logout'];
}

