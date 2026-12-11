// src/auth/decorators.ts
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const IS_ADMIN_KEY = 'isAdmin';

/** Rota acessível sem login (ex.: health check). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Rota restrita aos UIDs listados em ADMIN_UIDS (separados por vírgula). */
export const AdminOnly = () => SetMetadata(IS_ADMIN_KEY, true);

export interface AuthUser {
  uid: string;          // Firebase UID
  id?: string;          // Mongo _id (string)
  _id?: string;         // alias, usado pelos controllers existentes
  userId?: string;      // alias, usado pelo reading-journal
  email?: string;
}
