import type { IAIChatActivityEvent, IAIToolActivity, IAIToolActivitySummary } from '@shared/types/ai';
import { getErrorMessage } from '@shared/utils/error';

const toolsWithDetails = new Set([
  'list_projects', 'list_connections', 'get_connection_info', 'search_database_objects',
  'get_table_schema', 'get_function_definition', 'explain_query_plan', 'request_query_execution',
  'list_theme_options', 'get_active_theme_colors',
]);
const inputFields = new Set([
  'connection', 'table', 'schema', 'query', 'functionName', 'objectType', 'paths', 'prefix', 'limit',
]);
const maxDetailLength = 4000;

const preview = (value: unknown) => {
  try {
    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
    return text && (text.length > maxDetailLength ? text.slice(0, maxDetailLength) + '…' : text);
  } catch {
    return undefined;
  }
};

export const createAIChatActivity = (
  requestId?: string,
  emit?: (event: IAIChatActivityEvent) => void,
  signal?: AbortSignal,
) => {
  const calls = new Map<string, IAIToolActivitySummary>();
  const publish = (activity: IAIToolActivity) => {
    if (!requestId || signal?.aborted) return;
    // Activity is best-effort; losing the renderer must not affect tool execution.
    try {
      emit?.({ requestId, activity });
    } catch { /* Renderer unavailable. */ }
  };

  return {
    start(callId: string, toolName: string, input: unknown) {
      if (signal?.aborted || calls.size >= 100 || calls.has(callId)) return;
      const activity: IAIToolActivitySummary = { id: callId, toolName, status: 'running' };
      calls.set(callId, activity);
      const safeInput = toolsWithDetails.has(toolName) && input && typeof input === 'object'
        ? Object.fromEntries(Object.entries(input).filter(([key, value]) =>
            inputFields.has(key) && (
              typeof value === 'string' || typeof value === 'number' ||
              (key === 'paths' && Array.isArray(value) && value.every((path) => typeof path === 'string'))
            ),
          ))
        : undefined;
      publish({ ...activity, input: preview(safeInput) });
    },
    finish(callId: string, output: unknown, failed = false) {
      const call = calls.get(callId);
      if (!call || signal?.aborted) return;
      const activity: IAIToolActivitySummary = { ...call, status: failed ? 'failed' : 'completed' };
      calls.set(callId, activity);
      publish({
        ...activity,
        output: toolsWithDetails.has(call.toolName)
          ? preview(failed ? getErrorMessage(output) : output)
          : undefined,
      });
    },
    summaries() {
      return calls.size ? Array.from(calls.values()) : undefined;
    },
  };
};
