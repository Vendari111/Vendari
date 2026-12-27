import html
import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

from vendari_api.resend_backend import ResendBackend

logger = logging.getLogger(__name__)


def send_auth_event_email(user, event):
    if event not in {'login', 'logout'}:
        raise ValueError('Authentication email event must be login or logout.')
    if not user.email:
        return False

    try:
        action = 'signed in' if event == 'login' else 'signed out'
        subject = 'New sign-in to your Vendari account' if event == 'login' else 'Your Vendari account was signed out'
        occurred_at = timezone.localtime().strftime('%B %d, %Y at %I:%M %p %Z')
        login_url = f'{getattr(settings, "DASHBOARD_URL", "").rstrip("/")}/login'
        greeting_name = html.escape(user.full_name.strip() or 'there')
        safe_login_url = html.escape(login_url, quote=True)
        text = (
            f'Hi {user.full_name.strip() or "there"},\n\n'
            f'Your Vendari account was {action} on {occurred_at}.\n\n'
            'If you did not initiate this activity, reset your password immediately. '
            f'Visit {login_url} and choose “Forgot your password?” on the sign-in page.\n\n'
            'The Vendari team\n'
        )
        markup = (
            '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0B1220;'
            'max-width:600px;margin:auto;padding:24px">'
            f'<h1 style="color:#06122B">Vendari account {action}</h1>'
            f'<p>Hi {greeting_name},</p>'
            f'<p>Your Vendari account was {action} on <strong>{html.escape(occurred_at)}</strong>.</p>'
            '<p>If you did not initiate this activity, reset your password immediately. '
            f'<a href="{safe_login_url}">Go to Vendari sign-in</a> and choose '
            '<strong>Forgot your password?</strong>.</p>'
            '<p>The Vendari team</p></div>'
        )
        from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', '').strip() or 'Vendari Support Team <support@vendari.name.ng>'
        if from_email.lower().endswith('@gmail.com'):
            from_email = 'Vendari Support Team <support@vendari.name.ng>'

        message = EmailMultiAlternatives(
            subject=subject,
            body=text,
            from_email=from_email,
            to=[user.email],
        )
        message.attach_alternative(markup, 'text/html')
        sent = ResendBackend().send_messages([message])
        if sent != 1:
            raise RuntimeError(f'Resend accepted {sent} authentication notification emails; expected 1.')
        logger.info('[AUTH_EVENT_EMAIL] Resend accepted %s notification for user=%s', event, user.pk)
        return True
    except Exception:
        logger.exception('[AUTH_EVENT_EMAIL] Failed to send %s notification for user=%s', event, user.pk)
        return False
