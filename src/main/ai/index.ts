import type { IAIChatRequest } from '@shared/types/ai';
import type { WebContents } from 'electron';
import { isTrustedRenderer } from '../ipc/security';
import addListener from '../utils/addListener';

let chatModule: Promise<typeof import('./chat')> | undefined;
const requestSenders = new WeakMap<IAIChatRequest, WebContents>();

const loadChatModule = () => {
  chatModule ??= import('./chat').catch((error: unknown) => {
    chatModule = undefined;
    throw error;
  });

  return chatModule;
};

addListener('@post:ai_chat_message', async (request) => {
  const sender = requestSenders.get(request);
  return (await loadChatModule()).sendAIChatMessage(request, (event) => {
    if (sender && !sender.isDestroyed() && isTrustedRenderer(sender)) {
      sender.send('@event:ai_chat_activity', event);
    }
  });
}, (sender, request) => {
  requestSenders.set(request, sender);
});
addListener('@post:cancel_ai_chat_message', async (requestId) => {
  // Aguarda o mesmo carregamento do envio: o controller será registrado antes do cancelamento.
  if (!chatModule) return false;
  const chat = await chatModule.catch(() => undefined);
  return chat?.cancelAIChatMessage(requestId) ?? false;
});
addListener('@post:test_ai_provider', async (provider) =>
  (await loadChatModule()).testAIProvider(provider),
);
