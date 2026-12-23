let sequence = 0;

// Идентификатор нужен только для строк черновика, в том числе в небезопасном контексте браузера.
export function processRowId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `row-${Date.now().toString(36)}-${(++sequence).toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}
