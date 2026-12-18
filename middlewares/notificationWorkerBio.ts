// Legacy Horizon worker stub retained safely; Pixora notifications are persisted via notificationModel & Socket.IO.
export const notificationDeadLetterQueue: Array<{
  failedAt: Date;
  lastError: string;
}> = [];
