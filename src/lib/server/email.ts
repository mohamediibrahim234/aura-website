import 'server-only';

import { appendFile, mkdir } from 'fs/promises';
import path from 'path';
import { Resend } from 'resend';

/**
 * Order notification email.
 *
 * Test mode is the default: with no RESEND_API_KEY the message is still composed and is
 * appended to data/outbox.log instead of being sent. Nothing throws, so a missing key can
 * never cost a customer their order. Add the key to .env.local and it starts sending —
 * no code change.
 */

const LOG_PATH = path.join(process.cwd(), 'data', 'outbox.log');

export type OrderEmail = {
  id: string;
  createdAt: string;
  total: number;
  subtotal: number;
  discount: number;
  shipping: number;
  currency: string;
  payment: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    governorate: string;
    city: string;
    street: string;
    notes?: string;
  };
  items: { name: string; colour: string; size: string; qty: number; price: number }[];
};

const money = (n: number, c: string) => `${n.toLocaleString('en-EG')} ${c}`;
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

function renderHtml(o: OrderEmail) {
  const rows = o.items
    .map(
      (i) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #23231f">
          <div style="color:#EFEDE8;font-size:14px">${esc(i.name)}</div>
          <div style="color:#8A8880;font-size:12px">${esc(i.colour)} · ${esc(i.size)} · ×${i.qty}</div>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #23231f;text-align:right;color:#C2A15C;font-size:14px;white-space:nowrap">
          ${money(i.price * i.qty, o.currency)}
        </td>
      </tr>`
    )
    .join('');

  const line = (label: string, value: string, gold = false) =>
    `<tr>
      <td style="padding:4px 0;color:#8A8880;font-size:13px">${label}</td>
      <td style="padding:4px 0;text-align:right;font-size:13px;color:${gold ? '#C2A15C' : '#EFEDE8'}">${value}</td>
    </tr>`;

  const c = o.customer;
  return `<!doctype html><html><body style="margin:0;background:#0B0B0C;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:40px 24px">
    <div style="letter-spacing:.35em;font-size:12px;color:#C2A15C;margin-bottom:28px">AURA</div>
    <h1 style="color:#EFEDE8;font-size:22px;margin:0 0 6px">New order</h1>
    <p style="color:#8A8880;font-size:13px;margin:0 0 28px">
      ${esc(o.id)} · ${new Date(o.createdAt).toLocaleString('en-GB')}
    </p>

    <table style="width:100%;border-collapse:collapse">${rows}</table>

    <table style="width:100%;border-collapse:collapse;margin-top:18px">
      ${line('Subtotal', money(o.subtotal, o.currency))}
      ${o.discount ? line('Discount', `− ${money(o.discount, o.currency)}`) : ''}
      ${line('Shipping', o.shipping ? money(o.shipping, o.currency) : 'Free')}
      ${line('Total', money(o.total, o.currency), true)}
      ${line('Payment', esc(o.payment))}
    </table>

    <h2 style="color:#EFEDE8;font-size:14px;margin:32px 0 10px">Customer</h2>
    <div style="color:#8A8880;font-size:13px;line-height:1.7">
      ${esc(c.name)}<br>
      <a href="tel:${esc(c.phone)}" style="color:#C2A15C;text-decoration:none">${esc(c.phone)}</a>
      ${c.email ? `<br><a href="mailto:${esc(c.email)}" style="color:#C2A15C;text-decoration:none">${esc(c.email)}</a>` : ''}
      <br>${esc(c.street)}, ${esc(c.city)}, ${esc(c.governorate)}
      ${c.notes ? `<br><span style="color:#6E6C66">Notes: ${esc(c.notes)}</span>` : ''}
    </div>
  </div></body></html>`;
}

function renderText(o: OrderEmail) {
  const c = o.customer;
  return [
    `NEW ORDER — ${o.id}`,
    new Date(o.createdAt).toLocaleString('en-GB'),
    '',
    ...o.items.map((i) => `  ${i.qty}× ${i.name} (${i.colour}, ${i.size}) — ${money(i.price * i.qty, o.currency)}`),
    '',
    `Subtotal: ${money(o.subtotal, o.currency)}`,
    o.discount ? `Discount: -${money(o.discount, o.currency)}` : null,
    `Shipping: ${o.shipping ? money(o.shipping, o.currency) : 'Free'}`,
    `TOTAL:    ${money(o.total, o.currency)}`,
    `Payment:  ${o.payment}`,
    '',
    'CUSTOMER',
    `  ${c.name}`,
    `  ${c.phone}${c.email ? ` · ${c.email}` : ''}`,
    `  ${c.street}, ${c.city}, ${c.governorate}`,
    c.notes ? `  Notes: ${c.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export type SendResult = { sent: boolean; mode: 'resend' | 'test'; detail?: string };

/** One path for every outbound message, so test mode behaves identically for all of them. */
async function deliver(
  to: string[],
  subject: string,
  html: string,
  text: string,
  replyTo?: string
): Promise<SendResult> {
  if (!to.length) return { sent: false, mode: 'test', detail: 'no recipients' };
  const key = process.env.RESEND_API_KEY;

  if (!key) {
    await mkdir(path.dirname(LOG_PATH), { recursive: true });
    await appendFile(
      LOG_PATH,
      `\n=== ${new Date().toISOString()} TEST MODE (RESEND_API_KEY unset)\n` +
        `To: ${to.join(', ')}\nSubject: ${subject}\n\n${text}\n`,
      'utf8'
    );
    return { sent: false, mode: 'test', detail: 'logged to data/outbox.log' };
  }

  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from: process.env.ORDER_EMAIL_FROM || 'AURA <onboarding@resend.dev>',
      to,
      subject,
      html,
      text,
      replyTo,
    });
    if (error) return { sent: false, mode: 'resend', detail: error.message };
    return { sent: true, mode: 'resend' };
  } catch (err) {
    return {
      sent: false,
      mode: 'resend',
      detail: err instanceof Error ? err.message : 'send failed',
    };
  }
}

export async function sendPasswordReset(to: string, url: string, minutes: number) {
  const subject = 'Reset your AURA admin password';
  const html = `<!doctype html><html><body style="margin:0;background:#0B0B0C;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
  <div style="max-width:520px;margin:0 auto;padding:40px 24px">
    <div style="letter-spacing:.35em;font-size:12px;color:#C2A15C;margin-bottom:28px">AURA</div>
    <h1 style="color:#EFEDE8;font-size:20px;margin:0 0 14px">Reset your password</h1>
    <p style="color:#8A8880;font-size:14px;line-height:1.7;margin:0 0 26px">
      Use the link below to choose a new password. It works once and expires in
      ${minutes} minutes.
    </p>
    <p style="margin:0 0 30px">
      <a href="${esc(url)}" style="display:inline-block;background:#C2A15C;color:#0B0B0C;
         text-decoration:none;padding:14px 26px;font-size:13px;letter-spacing:.12em;
         text-transform:uppercase">Choose a new password</a>
    </p>
    <p style="color:#6E6C66;font-size:12px;line-height:1.7;margin:0 0 8px">
      If the button does not work, paste this into your browser:
    </p>
    <p style="color:#8A8880;font-size:12px;word-break:break-all;margin:0 0 26px">${esc(url)}</p>
    <p style="color:#6E6C66;font-size:12px;line-height:1.7;margin:0">
      Did not request this? Ignore this email — your password stays as it is.
    </p>
  </div></body></html>`;

  const text = [
    'RESET YOUR AURA ADMIN PASSWORD',
    '',
    `This link works once and expires in ${minutes} minutes:`,
    url,
    '',
    'Did not request this? Ignore this email — your password stays as it is.',
  ].join('\n');

  return deliver([to], subject, html, text);
}

export async function sendOrderNotification(
  to: string[],
  order: OrderEmail
): Promise<SendResult> {
  return deliver(
    to,
    `New order ${order.id} — ${money(order.total, order.currency)}`,
    renderHtml(order),
    renderText(order),
    order.customer.email || undefined
  );
}
