import { Alert } from 'react-native';
import { getErrorMessage } from '@/core/error-handling/errorMessage';

export class TimeoutError extends Error {
  constructor(message = 'The server is taking too long to respond. Please try again.') {
    super(message);
    this.name = 'TimeoutError';
    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}

export class ConnectionError extends Error {
  constructor(
    message = 'Unable to connect to the server. Please check your network connection and try again.'
  ) {
    super(message);
    this.name = 'ConnectionError';
    Object.setPrototypeOf(this, ConnectionError.prototype);
  }
}

export const isTimeoutError = (err: unknown): boolean => {
  if (!err) return false;
  if (typeof err === 'object') {
    const name = String((err as { name?: unknown }).name);
    if (name === 'TimeoutError' || name === 'AbortError') return true;
    if ('statusCode' in err && (err as { statusCode?: unknown }).statusCode === 408) return true;
  }
  const msg = (getErrorMessage(err) || '').toLowerCase();
  return (
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('abort')
  );
};

export const isConnectionError = (err: unknown): boolean => {
  if (!err) return false;
  if (typeof err === 'object') {
    if ('name' in err && (err as { name?: unknown }).name === 'ConnectionError') return true;
    if ('statusCode' in err && (err as { statusCode?: unknown }).statusCode === 0) return true;
  }
  const msg = (getErrorMessage(err) || '').toLowerCase();
  return (
    msg.includes('connectexception') ||
    msg.includes('failed to connect') ||
    msg.includes('unable to connect') ||
    msg.includes('network error') ||
    msg.includes('network request failed') ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('networkerror') ||
    msg.includes('connection refused') ||
    msg.includes('sockettimeoutexception') ||
    msg.includes('cannot connect') ||
    msg.includes('no route to host') ||
    msg.includes('unreachable')
  );
};

export const isServerError = (err: unknown): boolean => {
  if (err && typeof err === 'object') {
    if ('statusCode' in err && (err as { statusCode?: number }).statusCode === 500) return true;
    if ('status' in err && (err as { status?: number }).status === 500) return true;
  }
  const msg = (getErrorMessage(err) || '').toLowerCase();
  return (
    msg.includes('500') ||
    msg.includes('no static resource') ||
    msg.includes('internal server') ||
    msg.includes('server error') ||
    msg.includes('unexpected company registration error')
  );
};

export const isValidationError = (err: unknown): boolean => {
  if (err && typeof err === 'object') {
    if ('statusCode' in err && (err as { statusCode?: number }).statusCode === 400) return true;
    if ('status' in err && (err as { status?: number }).status === 400) return true;
  }
  const msg = (getErrorMessage(err) || '').toLowerCase();
  return (
    msg.includes('validation failed') ||
    msg.includes('bad request') ||
    msg.includes('mandatory documents are missing') ||
    msg.includes('authorizedcapital and paidupcapital are required') ||
    msg.includes('paidupcapital cannot exceed authorizedcapital')
  );
};

export const isAuthError = (err: unknown): boolean => {
  if (err && typeof err === 'object') {
    if ('statusCode' in err && ((err as { statusCode?: number }).statusCode === 401 || (err as { statusCode?: number }).statusCode === 403)) return true;
    if ('status' in err && ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403)) return true;
  }
  const msg = (getErrorMessage(err) || '').toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('unauthorized') ||
    msg.includes('session expired') ||
    msg.includes('authenticated customer is required')
  );
};

export const isConflictError = (err: unknown): boolean => {
  if (err && typeof err === 'object') {
    if ('statusCode' in err && (err as { statusCode?: number }).statusCode === 409) return true;
    if ('status' in err && (err as { status?: number }).status === 409) return true;
  }
  const msg = (getErrorMessage(err) || '').toLowerCase();
  return (
    msg.includes('409') ||
    msg.includes('conflict') ||
    msg.includes('already exists') ||
    msg.includes('conflicts with an existing record')
  );
};

export interface ErrorAlertInfo {
  title: string;
  message: string;
}

export const getCompanyRegistrationErrorInfo = (
  err: unknown,
  fallbackTitle = 'Company Registration Error',
  fallbackMessage = 'Failed to process request. Please try again.'
): ErrorAlertInfo => {
  if (isTimeoutError(err)) {
    return {
      title: 'Request Timed Out',
      message: 'The server is taking too long to respond. Please try again.',
    };
  }
  if (isConnectionError(err)) {
    return {
      title: 'Connection Error',
      message: 'Unable to connect to the server. Please check your network connection and try again.',
    };
  }
  if (isAuthError(err)) {
    return {
      title: 'Authentication Error',
      message: 'Your session has expired. Please log in again to continue.',
    };
  }
  if (isValidationError(err)) {
    const rawMsg = getErrorMessage(err);
    const cleanMsg = rawMsg
      ? rawMsg
          .replace(/https?:\/\/[^\s]+/gi, '')
          .replace(/^HTTP error! Status: 400\.\s*Details:\s*/i, '')
          .trim()
      : '';
    return {
      title: 'Validation Error',
      message: cleanMsg || 'The submission was rejected due to incomplete or invalid data. Please review your details.',
    };
  }
  if (isServerError(err)) {
    return {
      title: 'Server Error',
      message: 'The server encountered an issue. Please try again shortly.',
    };
  }
  if (isConflictError(err)) {
    const rawMsg = (getErrorMessage(err) || '').toLowerCase();
    const isDuplicate = rawMsg.includes('already exists') || rawMsg.includes('duplicate');
    return {
      title: 'Submission Conflict',
      message: isDuplicate
        ? 'An application with these details already exists. Please review your existing application.'
        : 'Some company registration details conflict with an existing record. Please review the highlighted information.',
    };
  }

  const rawMsg = getErrorMessage(err);
  const cleanMsg = rawMsg ? rawMsg.replace(/https?:\/\/[^\s]+/gi, '').trim() : fallbackMessage;

  return {
    title: fallbackTitle,
    message: cleanMsg || fallbackMessage,
  };
};

export const showCompanyRegistrationErrorAlert = (
  err: unknown,
  fallbackTitle = 'Company Registration Error',
  fallbackMessage = 'Failed to process request. Please try again.'
): void => {
  const { title, message } = getCompanyRegistrationErrorInfo(err, fallbackTitle, fallbackMessage);
  console.warn(`[CompanyRegistration Handled Error] [${title}] ${message}`, err);
  Alert.alert(title, message);
};
