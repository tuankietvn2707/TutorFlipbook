export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, _path: string): never {
  // Do not include account details or document paths in user-visible errors.
  const code = (error as { code?: string })?.code || 'incomplete-data';
  console.warn('Firestore', operationType, code);
  throw new Error('Không thể hoàn tất thao tác Firebase. Kiểm tra kết nối và dữ liệu rồi thử lại.',
    { cause: error });
}
