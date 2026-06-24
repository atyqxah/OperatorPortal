import { json } from '@remix-run/node';
import type { ActionFunction } from '@remix-run/node';
import crypto from 'crypto';
import speakeasy from 'speakeasy';

import { prismaByCompany } from '../../utils/db.server';

interface UserData {
  companyId: string;
  email: string;
  auth2faData?: {
    secret_key: string;
    url: string;
  };
}

interface RequestData {
  userData: UserData;
  auth2fa: string;
}

interface ProfileInfo {
  secret_key?: string;
  image_url?: string;
  authentication_2fa?: boolean;
  [key: string]: any;
}

interface CompanyUser {
  id: string;
  email: string;
  profileInfo: ProfileInfo;
}

const ENCRYPTION_KEY = crypto
  .createHash('sha256')
  .update(process.env.ENCRYPTION_KEY || 'default_secret_key_123')
  .digest('base64')
  .slice(0, 32);
const IV_LENGTH = 16;

const encrypt = (text: string): string => {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
};

const decrypt = (text: string | undefined): string => {
  if (!text) {
    return '';
  }
  const textParts = text.split(':');
  const iv = Buffer.from(textParts[0], 'hex');
  const encryptedText = Buffer.from(textParts[1], 'hex');
  const decipher = crypto.createDecipheriv(
    'aes-256-cbc',
    Buffer.from(ENCRYPTION_KEY),
    iv
  );
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

export const action: ActionFunction = async ({ request }) => {
  switch (request.method) {
    case 'POST': {
      try {
        const data: RequestData = await request.json();

        const user = await prismaByCompany(data.userData.companyId).companyUser.findFirst({
          where: {
            email: data.userData.email,
          },
        }) as CompanyUser | null;

        const existingSecret = decrypt(user?.profileInfo?.secret_key);
        const newSecret = data.userData.auth2faData?.secret_key;

        const verified = speakeasy.totp.verify({
          secret: existingSecret ? existingSecret : newSecret!,
          encoding: 'base32',
          token: data.auth2fa,
        });

        let encryptedKey: string;
        let newImageUrl: string | undefined;
        if (verified) {
          if (existingSecret) {
            encryptedKey = encrypt(existingSecret);
            newImageUrl = user?.profileInfo?.image_url;
          } else {
            encryptedKey = encrypt(data.userData.auth2faData!.secret_key);
            newImageUrl = data.userData.auth2faData?.url;
          }

          const auth2fa = {
            authentication_2fa: true,
            secret_key: encryptedKey,
            image_url: newImageUrl,
          };

          const updatedProfileInfo = {
            ...user!.profileInfo,
            ...auth2fa,
          };

          await prismaByCompany(data.userData.companyId).companyUser.update({
            where: { id: user!.id },
            data: { profileInfo: updatedProfileInfo },
          });

          return json({ success: true, message: 'Successfully Authenticated' });
        } else {
          return json({ success: false, message: 'Invalid Authentication Code' });
        }
      } catch (error) {
        console.error('Error handling two factor authentication:', error);
        return json({
          success: false,
          data: null,
          message: 'Two factor authentication failed',
        });
      }
    }
    default:
      return json({ success: false, message: 'Method not allowed' });
  }
};
