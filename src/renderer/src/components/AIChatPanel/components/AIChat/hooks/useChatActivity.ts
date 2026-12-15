import React from 'react';
import type { IAIToolActivity } from '@shared/types/ai';

// Keep only recent details in memory. The persisted message contains summaries.
const maxDetailedMessages = 10;

export const useChatActivity = (chatId: string) => {
  const [detailsByMessage, setDetailsByMessage] = React.useState(new Map<string, Map<string, IAIToolActivity>>());
  const currentChat = React.useRef(chatId);

  const recordActivity = React.useCallback((messageId: string, activity: IAIToolActivity) => {
    if (currentChat.current !== chatId) return;
    setDetailsByMessage((previous) => {
      const next = new Map(previous);
      const calls = new Map(next.get(messageId));
      calls.set(activity.id, { ...calls.get(activity.id), ...activity });
      next.delete(messageId);
      next.set(messageId, calls);
      if (next.size > maxDetailedMessages) next.delete(next.keys().next().value);
      return next;
    });
  }, [chatId]);

  const discardActivity = React.useCallback((messageId: string) => {
    if (currentChat.current !== chatId) return;
    setDetailsByMessage((previous) => {
      if (!previous.has(messageId)) return previous;
      const next = new Map(previous);
      next.delete(messageId);
      return next;
    });
  }, [chatId]);

  React.useLayoutEffect(() => {
    currentChat.current = chatId;
    setDetailsByMessage(new Map());
  }, [chatId]);

  return { detailsByMessage, recordActivity, discardActivity };
};
