import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  void _next;
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.message]));
    response.status(400).json({ data: null, error: { code: 'VALIDATION_ERROR', message: '请检查输入内容。', fields } });
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.status).json({ data: null, error: { code: error.code, message: error.message, fields: error.fields } });
    return;
  }
  console.error(error);
  response.status(500).json({ data: null, error: { code: 'INTERNAL_ERROR', message: '本地服务处理失败，请重试。' } });
};
