import {
  unstable_composeUploadHandlers,
  unstable_createMemoryUploadHandler,
} from '@remix-run/node';
import crypto from 'crypto';

import { s3UploadPublicHandler } from './aws.server';

// ================================================== GLOBAL VARIABLES ================================================== //
const nums = '0123456789';
const lowerAlpha = 'abcdefghijklmnopqrstuvwxyz';
// const upperAlpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const chars = nums + lowerAlpha;

/**
 * Type for randomValue function parameters
 */
type ValueType = 'number' | 'alphabet' | 'alphanumeric';
type CapType = boolean | 'random';

/**
 * Generates a random value of specified length and type
 * @param length Length of the random value
 * @param type Type of characters to include
 * @param capOnly Whether to capitalize the result
 * @returns Random generated string
 */
const randomValue = (
  length: number,
  type: ValueType = 'alphanumeric',
  capOnly?: CapType
): string => {
  let value = '';
  if (type === 'number') {
    // numbers
    for (let i = 0; i < length; i++) {
      value += nums[Math.floor(Math.random() * nums.length)];
    }
  } else if (type === 'alphabet') {
    // alphabet
    for (let i = 0; i < length; i++) {
      value += lowerAlpha[Math.floor(Math.random() * lowerAlpha.length)];
    }
  } else {
    // alphanumeric
    for (let i = 0; i < length; i++) {
      value += chars[Math.floor(Math.random() * chars.length)];
    }
  }

  if (capOnly && capOnly === true) return value.toUpperCase();
  if (capOnly && capOnly === 'random') {
    return value
      .split('')
      .map(x => {
        const bool = Math.random() < 0.5;
        if (bool) return x.toUpperCase();
        return x;
      })
      .join('');
  }

  return value;
};

/**
 * Generates a random ID with specified length
 * @param length Length of the ID
 * @returns Random ID string
 */
const makeid = (length: number): string => {
  let result = '';
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const charactersLength = characters.length;
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
};

/**
 * Distributes a quantity into an array, with a maximum of 5000 per entry
 * @param qty Total quantity to distribute
 * @param array Array to populate with distributed values
 * @param cb Callback function to execute when distribution is complete
 */
const distribute = (qty: number, array: number[], cb: () => void): void => {
  if (qty > 5000) {
    array.push(5000);
    const newQty = qty - 5000;
    distribute(newQty, array, cb);
  } else {
    array.push(qty);
    cb();
  }
};

/**
 * Calculates the difference in days between two dates
 * @param date1 Start date
 * @param date2 End date
 * @returns Number of days difference
 */
const differenceInDays = (date1: Date | string, date2: Date | string): number => {
  const startDate = new Date(date1);
  const endDate = new Date(date2);
  const ms = 1000;
  const s = 60;
  const m = 60;
  const h = 24;

  const timeDiff = endDate.getTime() - startDate.getTime();
  const dayDiff = timeDiff / (ms * s * m * h);
  return Math.ceil(dayDiff);
};

/**
 * Calculates the difference in months between two dates
 * @param date1 Start date
 * @param date2 End date
 * @returns Number of months difference
 */
const differenceInMonths = (date1: Date | string, date2: Date | string): number => {
  const startDate = new Date(date1);
  const endDate = new Date(date2);
  const startMonth = startDate.getMonth();
  const endMonth = endDate.getMonth();
  const startDay = startDate.getDate();
  const endDay = endDate.getDate();
  const startYear = startDate.getFullYear();
  const endYear = endDate.getFullYear();

  return (endDay - startDay) / 30 + endMonth - startMonth + 12 * (endYear - startYear);
};

/**
 * Formats a phone number for display
 * @param number Phone number string
 * @returns Formatted phone number
 */
const beautifyNumber = (number: string): string => {
  if (number[0] !== '0') {
    // is not 0
    return `+${number}`;
  }
  // is starting with 0
  return `+6${number}`;
};

/**
 * Formats a date as YYYY-MM-DD
 * @param d Optional date to format, defaults to current date
 * @returns Formatted date string
 */
const sqlDate = (d?: Date | string): string => {
  const date = d ? new Date(d) : new Date();
  const year = date.getFullYear();
  let month = (date.getMonth() + 1).toString();
  let day = date.getDate().toString();

  if (month.length < 2) month = `0${month}`;
  if (day.length < 2) day = `0${day}`;

  return `${year}-${month}-${day}`;
};

/**
 * Decrypts data using AES-256-GCM algorithm
 * @param data Encrypted data in hex format
 * @param authTag Authentication tag in hex format
 * @returns Decrypted and parsed JSON data
 */
function decryptData(data: string, authTag: string): any {
  const KEY = process.env.DRIVE_API_KEY as string;
  const IV = process.env.DRIVE_SECRET as string;
  const ALGORITHM = 'aes-256-gcm';

  // console.log('key -----', KEY);
  // console.log('iv -----', IV);

  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, IV);

  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  let decrypted = decipher.update(data, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

const uploadHandler: ReturnType<typeof unstable_composeUploadHandlers> =
  unstable_composeUploadHandlers((file: any) => {
    if (file?.name === 'image_url') {
      return s3UploadPublicHandler(file);
    }
    return Promise.resolve(null);
  }, unstable_createMemoryUploadHandler());

export {
  randomValue,
  differenceInDays,
  differenceInMonths,
  beautifyNumber,
  makeid,
  sqlDate,
  decryptData,
  distribute,
  uploadHandler,
};
