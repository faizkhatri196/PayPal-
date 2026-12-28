import nodemailer from 'nodemailer';
import { CONFIG } from '../config.js';
import { logger } from './logger.js';

export interface EmailSendResult {
  sent: boolean;
  provider: 'resend' | 'smtp' | 'unconfigured';
  error?: string;
}

export async function sendOtpEmail(toEmail: string, fullName: string, otp: string): Promise<EmailSendResult> {
  const subject = `Your Holdfast verification code: ${otp}`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0A2540;">
      <h2 style="margin: 0 0 12px;">holdfast.</h2>
      <p style="margin: 0 0 16px;">Hi ${fullName || 'there'},</p>
      <p style="margin: 0 0 16px;">Use the following 6-digit verification code to verify your email address. This code expires in 10 minutes.</p>
      <div style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; background: #F1F5F9; padding: 14px 20px; border-radius: 8px; text-align: center; margin-bottom: 16px;">
        ${otp}
      </div>
      <p style="margin: 0; font-size: 13px; color: #64748B;">If you did not request this code, you can safely ignore this email.</p>
    </div>
  `;

  // Option 1: Resend HTTP API (recommended on Render/Vercel)
  if (CONFIG.EMAIL.RESEND_API_KEY) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${CONFIG.EMAIL.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: CONFIG.EMAIL.FROM,
          to: [toEmail],
          subject,
          html,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        return { sent: true, provider: 'resend' };
      }
      const body = await res.text();
      logger.warn({ status: res.status, body }, 'Resend email delivery failed');
      return { sent: false, provider: 'resend', error: `HTTP ${res.status}` };
    } catch (err: any) {
      logger.warn({ err: err.message }, 'Resend email request failed');
      return { sent: false, provider: 'resend', error: err.message };
    }
  }

  // Option 2: Standard SMTP via nodemailer
  if (CONFIG.EMAIL.SMTP_HOST && CONFIG.EMAIL.SMTP_USER && CONFIG.EMAIL.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: CONFIG.EMAIL.SMTP_HOST,
        port: CONFIG.EMAIL.SMTP_PORT,
        secure: CONFIG.EMAIL.SMTP_PORT === 465,
        auth: {
          user: CONFIG.EMAIL.SMTP_USER,
          pass: CONFIG.EMAIL.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: CONFIG.EMAIL.FROM,
        to: toEmail,
        subject,
        html,
      });
      return { sent: true, provider: 'smtp' };
    } catch (err: any) {
      logger.warn({ err: err.message }, 'SMTP email delivery failed');
      return { sent: false, provider: 'smtp', error: err.message };
    }
  }

  return { sent: false, provider: 'unconfigured', error: 'No SMTP or RESEND_API_KEY configured on server' };
}
