import importlib
from datetime import timedelta
from unittest.mock import Mock, patch

from django.conf import settings
from django.contrib.auth.hashers import check_password
from django.core.mail import EmailMultiAlternatives
from django.test import SimpleTestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from businesses.models import Business, InviteCode
from vendari_api.resend_backend import ResendBackend
from vendari_api.email_templates import send_branded_email
from .models import PasswordResetCode, User
from .email_service import send_auth_event_email
from .views import send_welcome_email


class BrandedTransactionalEmailTests(SimpleTestCase):
	@override_settings(
		EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
		DEFAULT_FROM_EMAIL='hello@vendari.name.ng',
	)
	def test_template_sends_branded_html_and_escapes_dynamic_content(self):
		from django.core import mail

		mail.outbox.clear()
		sent = send_branded_email(
			'owner@example.com',
			'Activity notice',
			'Business activity was recorded.',
			'<New business>',
			['A sale contains <unsafe> content.'],
			details=(('Product', 'Tea & coffee'),),
			action_url='https://vendari.example/dashboard?source=email&sale=4',
		)

		self.assertTrue(sent)
		self.assertEqual(len(mail.outbox), 1)
		message = mail.outbox[0]
		self.assertEqual(message.to, ['owner@example.com'])
		self.assertEqual(message.from_email, 'hello@vendari.name.ng')
		html_body = message.alternatives[0][0]
		self.assertIn('&lt;New business&gt;', html_body)
		self.assertIn('Tea &amp; coffee', html_body)
		self.assertNotIn('<unsafe>', html_body)
		self.assertIn('Activity notice', message.subject)

	def test_template_skips_missing_recipient(self):
		self.assertFalse(send_branded_email('', 'Subject', 'Preheader', 'Heading', []))


class AuthEventNotificationTests(APITestCase):
	@patch('accounts.views.send_auth_event_email')
	def test_successful_password_login_sends_login_notice(self, notify):
		user = User.objects.create_user('login-alert@example.com', 'StrongPassword123!', is_verified=True)

		response = self.client.post('/api/auth/login/', {
			'email': user.email, 'password': 'StrongPassword123!',
		}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		notify.assert_called_once_with(user, 'login')

	@patch('accounts.views.send_auth_event_email')
	def test_failed_password_login_does_not_send_notice(self, notify):
		User.objects.create_user('failed-login@example.com', 'StrongPassword123!', is_verified=True)

		response = self.client.post('/api/auth/login/', {
			'email': 'failed-login@example.com', 'password': 'wrong-password',
		}, format='json')

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		notify.assert_not_called()

	def test_google_auth_routes_are_removed(self):
		for route in ('/api/auth/google/start/', '/api/auth/google/callback/', '/api/auth/google/exchange/'):
			with self.subTest(route=route):
				self.assertEqual(self.client.get(route).status_code, status.HTTP_404_NOT_FOUND)

	@patch('accounts.views.send_auth_event_email')
	def test_accepting_invite_sends_login_notice(self, notify):
		owner = User.objects.create_user('invite-owner@example.com', 'StrongPassword123!', is_verified=True)
		business = Business.objects.create(owner=owner, name='Invite Business')
		user_email = 'invite-member@example.com'
		InviteCode.objects.create(
			business=business,
			code='INVITE123',
			email=user_email,
			role='staff',
		)

		response = self.client.post('/api/auth/accept-invite/', {
			'token': 'INVITE123',
			'email': user_email,
			'password': 'StrongPassword123!',
		}, format='json')

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		notify.assert_called_once_with(User.objects.get(email=user_email), 'login')

	@patch('accounts.views.send_auth_event_email')
	def test_authenticated_logout_sends_logout_notice(self, notify):
		user = User.objects.create_user('logout-alert@example.com', 'StrongPassword123!', is_verified=True)
		self.client.force_authenticate(user)

		response = self.client.post('/api/auth/logout/')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		notify.assert_called_once_with(user, 'logout')

	@patch('accounts.views.send_auth_event_email')
	def test_unauthenticated_logout_does_not_send_notice(self, notify):
		response = self.client.post('/api/auth/logout/')

		self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
		notify.assert_not_called()

	@patch('accounts.email_service.ResendBackend.send_messages', side_effect=RuntimeError('Resend unavailable'))
	def test_resend_failure_does_not_block_login(self, _mock_send):
		user = User.objects.create_user('resend-down@example.com', 'StrongPassword123!', is_verified=True)

		response = self.client.post('/api/auth/login/', {
			'email': user.email, 'password': 'StrongPassword123!',
		}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertIn('access', response.data)

	def test_auth_event_email_includes_password_reset_guidance(self):
		user = User.objects.create_user('email-alert@example.com', 'StrongPassword123!', full_name='<Account owner>')
		response = Mock()
		response.raise_for_status.return_value = None

		with self.settings(
			DEFAULT_FROM_EMAIL='security@vendari.name.ng',
			DASHBOARD_URL='https://vendari.example',
			RESEND_API_KEY='test_key',
		), patch('vendari_api.resend_backend.requests.post', return_value=response) as resend_post:
			result = send_auth_event_email(user, 'login')

		self.assertTrue(result)
		payload = resend_post.call_args.kwargs['json']
		self.assertEqual(payload['to'], [user.email])
		self.assertEqual(payload['from'], 'security@vendari.name.ng')
		self.assertIn('If you did not initiate', payload['text'])
		self.assertIn('Forgot your password?', payload['text'])
		html_body = payload['html']
		self.assertIn('&lt;Account owner&gt;', html_body)
		self.assertIn('https://vendari.example/login', html_body)


class WelcomeStateTests(APITestCase):
	@patch('accounts.views.send_password_reset_email')
	def test_password_reset_request_is_generic_and_hashes_code(self, send_email):
		user = User.objects.create_user('reset@example.com', 'OldPassword123!', is_verified=True)
		response = self.client.post('/api/auth/password-reset/request/', {'email': user.email}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data['message'], 'If an account matches that email, a password reset code has been sent.')
		send_email.assert_called_once()
		reset = PasswordResetCode.objects.get(user=user)
		code = send_email.call_args.args[1]
		self.assertNotEqual(reset.code_hash, code)
		self.assertTrue(check_password(code, reset.code_hash))

		unknown = self.client.post('/api/auth/password-reset/request/', {'email': 'unknown@example.com'}, format='json')
		self.assertEqual(unknown.status_code, status.HTTP_200_OK)
		self.assertEqual(unknown.data, response.data)

	@patch('accounts.views.send_password_reset_email')
	def test_password_reset_is_single_use_and_expires(self, send_email):
		user = User.objects.create_user('reset-once@example.com', 'OldPassword123!', is_verified=True)
		self.client.post('/api/auth/password-reset/request/', {'email': user.email}, format='json')
		code = send_email.call_args.args[1]

		response = self.client.post('/api/auth/password-reset/confirm/', {
			'email': user.email, 'code': code, 'password': 'NewPassword123!',
		}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		login = self.client.post('/api/auth/login/', {'email': user.email, 'password': 'NewPassword123!'}, format='json')
		self.assertEqual(login.status_code, status.HTTP_200_OK)

		reused = self.client.post('/api/auth/password-reset/confirm/', {
			'email': user.email, 'code': code, 'password': 'AnotherPassword123!',
		}, format='json')
		self.assertEqual(reused.status_code, status.HTTP_400_BAD_REQUEST)

		reset = PasswordResetCode.objects.get(user=user)
		reset.used_at = None
		reset.expires_at = timezone.now() - timedelta(minutes=1)
		reset.save(update_fields=['used_at', 'expires_at'])
		expired = self.client.post('/api/auth/password-reset/confirm/', {
			'email': user.email, 'code': code, 'password': 'ExpiredPassword123!',
		}, format='json')
		self.assertEqual(expired.status_code, status.HTTP_400_BAD_REQUEST)
	def test_new_users_start_unseen_and_can_mark_welcome_seen(self):
		user = User.objects.create_user('welcome@test.local', 'password123')
		self.assertFalse(user.has_seen_welcome)

		self.client.force_authenticate(user)
		response = self.client.post('/api/auth/mark-welcome-seen/')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		user.refresh_from_db()
		self.assertTrue(user.has_seen_welcome)
		self.assertEqual(self.client.post('/api/auth/mark-welcome-seen/').status_code, status.HTTP_200_OK)

	@patch('accounts.views.send_welcome_email')
	def test_registration_defers_welcome_email_until_verification(self, mock_send_welcome_email):
		response = self.client.post('/api/auth/register/', {
			'email': 'new-owner@example.com',
			'password': 'StrongPass123!',
			'business_name': 'Bluebird Market',
		}, format='json')

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		mock_send_welcome_email.assert_not_called()

	@patch('django.core.mail.EmailMultiAlternatives.send', return_value=1)
	def test_welcome_email_uses_html_alternative_and_sends(self, mock_send):
		with self.settings(DEFAULT_FROM_EMAIL='hello@vendari.name.ng', RESEND_API_KEY='test_key', DASHBOARD_URL='https://dashboard.vendari.app'):
			result = send_welcome_email('new-owner@example.com', 'Bluebird Market')

		self.assertTrue(result)
		mock_send.assert_called_once()

	@patch('accounts.views.send_branded_email')
	def test_welcome_email_uses_actual_trial_expiry(self, send_email):
		trial_ends_at = timezone.now() + timedelta(days=14)
		with self.settings(RESEND_API_KEY='test_key'):
			send_welcome_email('new-owner@example.com', 'Bluebird Market', trial_ends_at)

		details = send_email.call_args.kwargs['details']
		self.assertEqual(details[1][0], 'Trial access through')
		self.assertEqual(details[1][1], trial_ends_at.strftime('%B %d, %Y').replace(' 0', ' '))
		self.assertNotIn('5-day', send_email.call_args.args[4][0])

	@patch('accounts.views.send_verification_email')
	@patch('accounts.views.send_welcome_email')
	def test_registration_sends_verification_code_before_welcome_email(self, mock_welcome_email, mock_verification_email):
		response = self.client.post('/api/auth/register/', {
			'email': 'verify-owner@example.com',
			'password': 'StrongPass123!',
			'business_name': 'Verify Co',
		}, format='json')

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		mock_verification_email.assert_called_once()
		self.assertEqual(mock_welcome_email.call_count, 0)
		self.assertFalse(User.objects.get(email='verify-owner@example.com').is_verified)

	@patch('accounts.views.send_welcome_email')
	@patch('accounts.views.send_verification_email')
	def test_verifying_code_marks_user_verified_and_sends_welcome_email(self, mock_verification_email, mock_welcome_email):
		user = User.objects.create_user('code-owner@example.com', 'StrongPass123!')
		Business.objects.create(owner=user, name='Code Owner Business')
		code = '123456'
		from accounts.models import EmailVerificationToken
		EmailVerificationToken.objects.create(user=user, token=code)

		response = self.client.post('/api/auth/verify-email/', {'code': code}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		user.refresh_from_db()
		self.assertTrue(user.is_verified)
		mock_welcome_email.assert_called_once_with('code-owner@example.com', user.businesses.first().name, None)
		self.assertEqual(mock_verification_email.call_count, 0)

	@patch('vendari_api.resend_backend.requests.post')
	def test_resend_backend_sends_html_alternative(self, mock_post):
		mock_post.return_value.raise_for_status.return_value = None
		message = EmailMultiAlternatives(
			subject='Welcome',
			body='Plain text body',
			from_email='hello@vendari.name.ng',
			to=['new-owner@example.com'],
		)
		message.attach_alternative('<p>HTML body</p>', 'text/html')

		with self.settings(RESEND_API_KEY='test_key', DEFAULT_FROM_EMAIL='hello@vendari.name.ng'):
			result = ResendBackend().send_messages([message])

		self.assertEqual(result, 1)
		mock_post.assert_called_once()
		payload = mock_post.call_args.kwargs['json']
		self.assertEqual(payload['html'], '<p>HTML body</p>')
		self.assertEqual(payload['text'], 'Plain text body')


class EmailAndDatabaseConfigTests(APITestCase):
	def test_email_backend_is_resend_only(self):
		project_settings = importlib.import_module('vendari_api.settings')
		self.assertEqual(project_settings.EMAIL_BACKEND, 'vendari_api.resend_backend.ResendBackend')
		self.assertNotEqual(project_settings.EMAIL_BACKEND, 'django.core.mail.backends.smtp.EmailBackend')

	def test_db_connection_reuse_is_enabled(self):
		self.assertEqual(settings.DATABASES['default']['CONN_MAX_AGE'], 60)
