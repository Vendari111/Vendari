import logging
import random
import secrets
import threading
from datetime import timedelta

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.contrib.auth.hashers import check_password, make_password
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from businesses.models import Business
from vendari_api.email_templates import send_branded_email
from vendari_api.rate_limits import rate_limited, too_many_requests
from .email_service import send_auth_event_email
from .models import EmailVerificationToken, PasswordResetCode, User
from .serializers import InviteAcceptSerializer, LoginSerializer, PasswordResetConfirmSerializer, PasswordResetRequestSerializer, RegisterSerializer, VerifyEmailSerializer
from .serializers_profile import CurrentUserSerializer

logger = logging.getLogger(__name__)


def send_verification_email(user_email, code):
    return send_branded_email(
        user_email,
        'Your Vendari verification code',
        'Enter this one-time code to verify your email and finish setting up your workspace.',
        'Verify your email',
        [
            'Enter this one-time code in Vendari to confirm your email address and finish setting up your business workspace.',
            'If you did not start this signup, you can safely ignore this email.',
        ],
        details=(('Your verification code', code),),
        action_label='Continue to Vendari',
        action_url=f'{settings.DASHBOARD_URL.rstrip("/")}/verify-email',
        eyebrow='ONE QUICK SECURITY CHECK',
    )


def send_password_reset_email(user_email, code):
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'onboarding@resend.dev').strip() or 'onboarding@resend.dev'
    subject = 'Reset your Vendari password'
    body = f'''We received a request to reset your Vendari password.

Your reset code is: {code}

This code expires in 10 minutes and can only be used once. If you did not request this, you can ignore this email.
'''
    html = f'''<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0B1220;max-width:560px;margin:auto;padding:24px"><h2>Reset your Vendari password</h2><p>Use this code to choose a new password:</p><p style="font-size:32px;letter-spacing:8px;font-weight:700;padding:18px;text-align:center;background:#eef3ff;border-radius:8px;color:#1d4ed8">{code}</p><p>This code expires in 10 minutes and can only be used once. If you did not request this, you can ignore this email.</p></div>'''
    message = EmailMultiAlternatives(subject=subject, body=body, from_email=from_email, to=[user_email])
    message.attach_alternative(html, 'text/html')
    return message.send(fail_silently=False)


def token_pair(user):
    refresh = RefreshToken.for_user(user)
    return {'access': str(refresh.access_token), 'refresh': str(refresh)}


def send_welcome_email(user_email, business_name, trial_ends_at=None):
    """
    Send a welcome email immediately and log any failure without breaking registration.
    This avoids background-thread issues on managed hosts where the request worker can
    terminate before a daemon thread finishes.
    """
    logger.info('[WELCOME_EMAIL] Sending onboarding email for user=%s', user_email)
    try:
        if not getattr(settings, 'RESEND_API_KEY', ''):
            raise ValueError('RESEND_API_KEY is not configured.')

        trial_end_date = trial_ends_at.strftime('%B %d, %Y').replace(' 0', ' ') if trial_ends_at else None
        trial_paragraph = (
            f'Your workspace trial is available through {trial_end_date}. Bring your daily sales, stock, '
            'customers, and expenses into one clear operating picture.'
            if trial_end_date
            else 'Your business workspace is ready. Bring your daily sales, stock, customers, and expenses into one clear operating picture.'
        )
        email_details = [('Workspace', business_name)]
        if trial_end_date:
            email_details.append(('Trial access through', trial_end_date))

        result = send_branded_email(
            user_email,
            f'Welcome to Vendari, {business_name}',
            f'{business_name} is ready for its first day with Vendari.',
            f'Welcome to Vendari, {business_name}',
            [
                trial_paragraph,
                'Start with the essentials, then explore the reporting, AI, voice, payment, and team tools available with Pro membership.',
                'You can review monthly or yearly Pro billing and current prices in your membership settings.',
            ],
            details=email_details,
            action_label='Open your workspace',
            action_url=f'{settings.DASHBOARD_URL.rstrip("/")}/dashboard',
            eyebrow='YOUR WORKSPACE IS READY',
        )
        logger.info('[WELCOME_EMAIL] Send completed: success=%s user=%s', result, user_email)
        return result
    except Exception:
        logger.exception('[WELCOME_EMAIL] EXCEPTION for %s', user_email)
        return False


def send_welcome_email_async(user_email, business_name):
    """Backward-compatible wrapper kept for callers that still prefer background execution."""
    logger.info('[WELCOME_EMAIL] Dispatching background thread for %s', user_email)
    thread = threading.Thread(target=send_welcome_email, args=(user_email, business_name), daemon=True)
    thread.start()


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if rate_limited(request, 'auth-register', limit=5, window=900):
            return too_many_requests('Too many registration attempts. Please try again later.')
        serializer = RegisterSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        code = ''.join(str(random.randint(0, 9)) for _ in range(6))
        for _ in range(10):
            if not EmailVerificationToken.objects.filter(token=code).exists():
                break
            code = ''.join(str(random.randint(0, 9)) for _ in range(6))

        EmailVerificationToken.objects.update_or_create(
            user=user,
            defaults={'token': code},
        )
        send_verification_email(user.email, code)

        return Response(
            {
                'message': 'Registration successful. A 6-digit verification code has been sent to your email.',
                'email': user.email,
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data['code']
        email = serializer.validated_data.get('email')

        verification_qs = EmailVerificationToken.objects.select_for_update().select_related('user')
        if email:
            verification_qs = verification_qs.filter(user__email__iexact=email)
        verification = verification_qs.filter(token=code).first()
        if verification is None:
            return Response({'error': 'Invalid verification code.'}, status=status.HTTP_400_BAD_REQUEST)

        verification.user.is_verified = True
        verification.user.save(update_fields=['is_verified'])
        verification.delete()

        business = Business.objects.filter(owner=verification.user).first()
        if business:
            send_welcome_email(verification.user.email, business.name, business.trial_ends_at)

        return Response({'message': 'Email verified successfully.'})


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if rate_limited(request, 'auth-login', limit=10, window=300):
            return too_many_requests('Too many login attempts. Please try again later.')
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        tokens = token_pair(user)
        send_auth_event_email(user, 'login')
        return Response(tokens)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        send_auth_event_email(request.user, 'logout')
        return Response({'message': 'You have been signed out.'})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        generic_response = {'message': 'If an account matches that email, a password reset code has been sent.'}
        if rate_limited(request, 'password-reset-request', limit=3, window=900):
            return too_many_requests()
        serializer = PasswordResetRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(generic_response, status=status.HTTP_200_OK)
        email = serializer.validated_data['email'].lower()
        if rate_limited(request, 'password-reset-request-email', limit=3, window=900, identifier=email):
            return Response(generic_response, status=status.HTTP_200_OK)
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is None:
            return Response(generic_response, status=status.HTTP_200_OK)
        code = f'{secrets.randbelow(100000000):08d}'
        PasswordResetCode.objects.update_or_create(
            user=user,
            defaults={
                'code_hash': make_password(code),
                'expires_at': timezone.now() + timedelta(minutes=10),
                'attempts': 0,
                'used_at': None,
            },
        )
        try:
            send_password_reset_email(user.email, code)
        except Exception:
            logger.exception('Password reset email failed for user=%s', user.pk)
        return Response(generic_response, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].lower()
        reset = PasswordResetCode.objects.select_for_update().select_related('user').filter(user__email__iexact=email).first()
        invalid = {'detail': 'The reset code is invalid or expired.'}
        if reset is None or reset.used_at or reset.expires_at <= timezone.now() or reset.attempts >= 5:
            return Response(invalid, status=status.HTTP_400_BAD_REQUEST)
        if not check_password(serializer.validated_data['code'], reset.code_hash):
            reset.attempts += 1
            reset.save(update_fields=['attempts'])
            return Response(invalid, status=status.HTTP_400_BAD_REQUEST)
        user = reset.user
        user.set_password(serializer.validated_data['password'])
        user.save(update_fields=['password'])
        reset.used_at = timezone.now()
        reset.save(update_fields=['used_at'])
        return Response({'message': 'Your password has been reset. You can now log in.'})


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(CurrentUserSerializer(request.user).data)


class MarkWelcomeSeenView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not request.user.has_seen_welcome:
            request.user.has_seen_welcome = True
            request.user.save(update_fields=('has_seen_welcome',))
        return Response({'has_seen_welcome': True})


class AcceptInviteView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = InviteAcceptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, business, membership = serializer.save()
        tokens = token_pair(user)
        send_auth_event_email(user, 'login')
        return Response(
            {'message': 'Invite accepted successfully.', 'business_id': business.id, 'role': membership.role, **tokens},
            status=status.HTTP_201_CREATED,
        )
