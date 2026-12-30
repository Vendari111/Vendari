import html
import logging
import threading

from django.conf import settings
from django.core.mail import EmailMultiAlternatives

from vendari_api.resend_backend import ResendBackend


logger = logging.getLogger(__name__)


def _deliver_via_resend(message, subject, recipient):
    try:
        sent = ResendBackend().send_messages([message])
        if sent != 1:
            logger.error(
                '[BRANDED_EMAIL] Resend accepted %s emails (expected 1): subject=%s recipient=%s',
                sent,
                subject,
                recipient,
            )
            return False
        logger.info('[BRANDED_EMAIL] Delivered via Resend: subject=%s recipient=%s', subject, recipient)
        return True
    except Exception:
        logger.exception('[BRANDED_EMAIL] Failed to send via Resend: subject=%s recipient=%s', subject, recipient)
        return False


def send_branded_email(
    recipient,
    subject,
    preheader,
    heading,
    paragraphs,
    *,
    details=(),
    action_label='Open Vendari',
    action_url=None,
    eyebrow='YOUR BUSINESS, IN FOCUS',
    background=False,
):
    if not recipient:
        return False

    safe = html.escape
    text_parts = [heading, '', *paragraphs]
    if details:
        text_parts.extend(['', *(f'{label}: {value}' for label, value in details)])
    if action_url:
        text_parts.extend(['', f'{action_label}: {action_url}'])
    text_body = '\n'.join(text_parts)

    detail_rows = ''.join(
        '<tr><td style="padding:12px 0;border-bottom:1px solid #e8edf5;color:#64748b;font-size:13px">'
        f'{safe(str(label))}</td><td align="right" style="padding:12px 0;border-bottom:1px solid #e8edf5;'
        f'color:#06122b;font-size:13px;font-weight:700">{safe(str(value))}</td></tr>'
        for label, value in details
    )
    paragraphs_html = ''.join(
        f'<p style="margin:0 0 16px;color:#526176;font-size:15px;line-height:1.7">{safe(str(paragraph))}</p>'
        for paragraph in paragraphs
    )
    cta_html = ''
    if action_url:
        safe_url = safe(str(action_url), quote=True)
        safe_label = safe(str(action_label))
        cta_html = (
            '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 8px">'
            '<tr><td bgcolor="#06122b" style="border-radius:10px">'
            f'<a href="{safe_url}" style="display:inline-block;padding:14px 22px;color:#ffffff;'
            f'font-size:14px;font-weight:700;text-decoration:none">{safe_label}</a>'
            '</td></tr></table>'
        )
    safe_preheader = safe(str(preheader))
    safe_heading = safe(str(heading))
    safe_eyebrow = safe(str(eyebrow))
    html_body = f'''<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>{safe_heading}</title></head>
<body style="margin:0;padding:0;background:#f2f5fa;color:#06122b;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">{safe_preheader}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f2f5fa">
<tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border:1px solid #e3e8f1;border-radius:16px;overflow:hidden">
<tr><td style="padding:22px 30px;background:#06122b">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
<td style="width:34px"><div style="width:30px;height:30px;border-radius:9px;background:#4683ec;color:#ffffff;text-align:center;font-size:18px;line-height:30px;font-weight:700">V</div></td>
<td style="padding-left:10px;color:#ffffff;font-size:17px;font-weight:700;letter-spacing:.02em">VENDARI</td>
<td align="right" style="color:#a9bad7;font-size:10px;letter-spacing:1.4px">{safe_eyebrow}</td>
</tr></table></td></tr>
<tr><td style="padding:34px 30px 30px">
<h1 style="margin:0 0 20px;color:#06122b;font-size:28px;line-height:1.2;letter-spacing:-.5px">{safe_heading}</h1>
{paragraphs_html}
{f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;padding:4px 16px;border:1px solid #e3e8f1;border-radius:12px;background:#f7f9fc">{detail_rows}</table>' if details else ''}
{cta_html}
</td></tr>
<tr><td style="padding:18px 30px;border-top:1px solid #e8edf5;color:#8792a2;font-size:12px;line-height:1.6">
Vendari · A clearer way to run your business<br>
<a href="mailto:support@vendari.name.ng" style="color:#4683ec;text-decoration:none">support@vendari.name.ng</a>
</td></tr>
</table>
<p style="margin:16px 0 0;color:#8792a2;font-size:11px">You received this service email about your Vendari workspace.</p>
</td></tr></table></body></html>'''

    from_email = (
        getattr(settings, 'DEFAULT_FROM_EMAIL', '').strip()
        or 'Vendari Support Team <support@vendari.name.ng>'
    )
    if from_email.lower().endswith('@gmail.com'):
        from_email = 'Vendari Support Team <support@vendari.name.ng>'

    try:
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[recipient],
        )
        message.attach_alternative(html_body, 'text/html')
        if background:
            thread = threading.Thread(
                target=_deliver_via_resend,
                args=(message, subject, recipient),
                daemon=True,
                name='vendari-email',
            )
            thread.start()
            return True
        return _deliver_via_resend(message, subject, recipient)
    except Exception:
        logger.exception('Branded transactional email failed: subject=%s recipient=%s', subject, recipient)
        return False
