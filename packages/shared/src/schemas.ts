import { z } from 'zod';
import { MAX_BIO, MAX_NAME } from './constants';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
/** Mail anyone can sign up for, so "your college email" would be wrong. */
const ANYONE = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'yahoo.in', 'icloud.com', 'proton.me'];
export const forAnyone = (domain: string) => ANYONE.includes(domain.trim().toLowerCase());
export const otpSchema = z.string().regex(/^\d{6}$/, 'Enter the 6 digit code.');
export const nameSchema = z.string().trim().min(1, 'Enter your first name.').max(MAX_NAME);
export const bioSchema = z.string().trim().max(MAX_BIO, `Up to ${MAX_BIO} characters.`);

/** Turns day, month and year text into YYYY-MM-DD, rejecting dates that do not exist. */
export function parseBirthDate(day: string, month: string, year: string, today = new Date()): string | null {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null;
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (y < 1900 || date > today) return null;
  return date.toISOString().slice(0, 10);
}

/** Only for showing the right screen. The server decides. */
export function ageOn(isoDate: string, today = new Date()): number {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d)) age--;
  return age;
}
