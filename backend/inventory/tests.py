import json
import urllib.error
from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from unittest.mock import patch
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from businesses.models import Business, Membership

from .models import InventoryItem


class InventoryApiTests(APITestCase):
    def setUp(self):
        self.user_a = User.objects.create_user('a@test.local', 'password123')
        self.user_b = User.objects.create_user('b@test.local', 'password123')
        self.business_a = Business.objects.create(owner=self.user_a, name='A')
        self.business_b = Business.objects.create(owner=self.user_b, name='B')
        Membership.objects.create(user=self.user_a, business=self.business_a, role='owner')
        Membership.objects.create(user=self.user_b, business=self.business_b, role='owner')
        self.business_a.trial_ends_at = timezone.now() + timedelta(days=5)
        self.business_a.save(update_fields=('trial_ends_at',))
        self.item_b = InventoryItem.objects.create(
            business=self.business_b, product_name='Hidden', qty_in_stock=5,
            reorder_level=1, cost_price='1.00', selling_price='2.00',
        )
        self.client.force_authenticate(self.user_a)

    def test_business_a_cannot_read_or_write_business_b_inventory(self):
        url = f'/api/businesses/{self.business_b.pk}/inventory/'
        self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)
        response = self.client.post(url, {'product_name': 'Nope', 'qty_in_stock': 1, 'cost_price': '1.00', 'selling_price': '2.00'})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    @patch('inventory.views.InventoryItemViewSet._meta_request')
    @patch('inventory.views.settings.WHATSAPP_BUSINESS_ACCOUNT_ID', 'waba-1')
    @patch('inventory.views.settings.WHATSAPP_ACCESS_TOKEN', 'token')
    def test_catalog_discovery_falls_back_to_owned_catalogs(self, meta_request):
        meta_request.side_effect = [
            urllib.error.HTTPError('https://graph.facebook.com', 400, 'unavailable', {}, None),
            {'data': [{'id': 'catalog-1', 'name': 'Main catalog', 'product_count': 1}]},
        ]

        response = self.client.get(f'/api/businesses/{self.business_a.pk}/inventory/meta-sync/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['catalogs'][0]['id'], 'catalog-1')
        self.assertEqual(meta_request.call_count, 2)

    @patch('inventory.views.InventoryItemViewSet._meta_request')
    @patch('inventory.views.settings.WHATSAPP_CATALOG_ID', 'catalog-1')
    @patch('inventory.views.settings.WHATSAPP_BUSINESS_ACCOUNT_ID', 'waba-1')
    @patch('inventory.views.settings.WHATSAPP_ACCESS_TOKEN', 'token')
    def test_configured_catalog_can_sync_when_catalog_listing_fails(self, meta_request):
        meta_request.side_effect = [
            urllib.error.HTTPError('https://graph.facebook.com', 400, 'unavailable', {}, None),
            urllib.error.HTTPError('https://graph.facebook.com', 400, 'unavailable', {}, None),
            {'data': [{'id': 'meta-product-1', 'name': 'Imported product', 'price': '12500', 'retailer_id': 'sku-1'}]},
        ]

        response = self.client.post(
            f'/api/businesses/{self.business_a.pk}/inventory/meta-sync/',
            {'catalog_id': 'catalog-1'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['imported'], 1)
        self.assertTrue(InventoryItem.objects.filter(business=self.business_a, code='sku-1').exists())



class ScreenshotImportTests(APITestCase):
    def setUp(self):
        self.user_a = User.objects.create_user('screens-a@test.local', 'password123')
        self.user_b = User.objects.create_user('screens-b@test.local', 'password123')
        self.business_a = Business.objects.create(owner=self.user_a, name='A')
        self.business_b = Business.objects.create(owner=self.user_b, name='B')
        Membership.objects.create(user=self.user_a, business=self.business_a, role='owner')
        Membership.objects.create(user=self.user_b, business=self.business_b, role='owner')
        self.business_a.trial_ends_at = timezone.now() + timedelta(days=5)
        self.business_a.save(update_fields=('trial_ends_at',))
        self.client.force_authenticate(self.user_a)
        self.url = f'/api/businesses/{self.business_a.pk}/inventory/screenshot-import/'

    @staticmethod
    def image(name='catalog.png', fmt='PNG'):
        from io import BytesIO
        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image
        buffer = BytesIO()
        Image.new('RGB', (40, 40), 'white').save(buffer, format=fmt)
        content_type = {'PNG': 'image/png', 'JPEG': 'image/jpeg', 'WEBP': 'image/webp'}[fmt]
        return SimpleUploadedFile(name, buffer.getvalue(), content_type=content_type)

    @staticmethod
    def gemini_response(payload):
        from types import SimpleNamespace
        return SimpleNamespace(text=payload if isinstance(payload, str) else json.dumps(payload))

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_extracts_products_from_screenshots(self, generate):
        generate.return_value = self.gemini_response({'products': [
            {'product_name': 'Ankara fabric', 'selling_price': '₦18,500', 'description': 'Soft premium fabric', 'category': 'Textiles', 'qty_in_stock': 4},
            {'product_name': 'Leather bag', 'selling_price': None, 'description': '', 'category': '', 'qty_in_stock': None},
        ]})

        response = self.client.post(self.url, {'images': [self.image(), self.image('catalog-2.jpg', 'JPEG')]}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)
        first, second = response.data['products']
        self.assertEqual(first['product_name'], 'Ankara fabric')
        self.assertEqual(first['selling_price'], '18500.00')
        self.assertEqual(first['qty_in_stock'], 4)
        self.assertEqual(first['category'], 'Textiles')
        self.assertIsNone(second['selling_price'])
        self.assertIsNone(second['qty_in_stock'])
        self.assertEqual(response.data['missing_prices'], 1)
        contents = generate.call_args.args[0]
        image_parts = [part for part in contents[0]['parts'] if 'inline_data' in part]
        self.assertEqual(len(image_parts), 2)
        self.assertEqual(generate.call_args.kwargs['response_mime_type'], 'application/json')
        self.assertFalse(InventoryItem.objects.filter(business=self.business_a).exists())

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_messy_price_strings_are_parsed_and_missing_prices_stay_empty(self, generate):
        generate.return_value = self.gemini_response('```json\n' + json.dumps({'products': [
            {'product_name': 'A', 'selling_price': '₦18,500'},
            {'product_name': 'B', 'selling_price': 'NGN 2,500.50'},
            {'product_name': 'C', 'selling_price': 'N7,000'},
            {'product_name': 'D', 'selling_price': 12000},
            {'product_name': 'E', 'selling_price': 'Price on request'},
            {'product_name': 'F', 'selling_price': '1,250,000'},
            {'product_name': '', 'selling_price': '500'},
            'not a product',
        ]}) + '\n```')

        response = self.client.post(self.url, {'images': [self.image()]}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        prices = {product['product_name']: product['selling_price'] for product in response.data['products']}
        self.assertEqual(prices, {
            'A': '18500.00', 'B': '2500.50', 'C': '7000.00', 'D': '12000.00', 'E': None, 'F': '1250000.00',
        })

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_duplicates_across_overlapping_screenshots_are_merged(self, generate):
        generate.return_value = self.gemini_response({'products': [
            {'product_name': 'Ankara Fabric', 'selling_price': None},
            {'product_name': 'ankara  fabric!', 'selling_price': '₦18,500', 'description': 'Soft'},
            {'product_name': 'Shoes', 'selling_price': '₦9,000'},
        ]})

        response = self.client.post(self.url, {'images': [self.image(), self.image('two.png')]}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)
        self.assertEqual(response.data['products'][0]['selling_price'], '18500.00')
        self.assertEqual(response.data['products'][0]['description'], 'Soft')

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_no_products_found_returns_clear_message(self, generate):
        generate.return_value = self.gemini_response({'products': []})

        response = self.client.post(self.url, {'images': [self.image()]}, format='multipart')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['code'], 'no_products')
        self.assertEqual(response.data['products'], [])

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_invalid_files_are_rejected_without_calling_gemini(self, generate):
        from django.core.files.uploadedfile import SimpleUploadedFile
        text_file = SimpleUploadedFile('list.csv', b'product_name,price', content_type='text/csv')
        response = self.client.post(self.url, {'images': [text_file]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['code'], 'unsupported_file')

        gif = SimpleUploadedFile('anim.gif', b'GIF89a' + b'\x00' * 20, content_type='image/gif')
        response = self.client.post(self.url, {'images': [gif]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['code'], 'unsupported_file')

        response = self.client.post(self.url, {}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['code'], 'no_images')

        response = self.client.post(self.url, {'images': [self.image(f'{i}.png') for i in range(9)]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['code'], 'too_many_images')
        generate.assert_not_called()

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_large_image_is_rejected(self, generate):
        from django.core.files.uploadedfile import SimpleUploadedFile
        big = SimpleUploadedFile('big.png', b'\x89PNG' + b'0' * (5 * 1024 * 1024 + 1), content_type='image/png')
        response = self.client.post(self.url, {'images': [big]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['code'], 'image_too_large')
        generate.assert_not_called()

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', 'test-key')
    @patch('inventory.screenshot_import.generate_content')
    def test_gemini_failures_return_clear_errors(self, generate):
        from ai_insights.gemini import GeminiRateLimitError
        generate.side_effect = GeminiRateLimitError('busy')
        response = self.client.post(self.url, {'images': [self.image()]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(response.data['code'], 'gemini_busy')

        generate.side_effect = RuntimeError('network down')
        response = self.client.post(self.url, {'images': [self.image()]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(response.data['code'], 'gemini_failed')

        generate.side_effect = None
        generate.return_value = self.gemini_response('not json at all')
        response = self.client.post(self.url, {'images': [self.image()]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(response.data['code'], 'unreadable_response')

    @patch('inventory.screenshot_import.settings.GEMINI_API_KEY', '')
    @patch('inventory.screenshot_import.generate_content')
    def test_gemini_not_configured(self, generate):
        response = self.client.post(self.url, {'images': [self.image()]}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(response.data['code'], 'gemini_not_configured')
        generate.assert_not_called()

    @patch('inventory.screenshot_import.generate_content')
    def test_other_business_cannot_use_screenshot_import(self, generate):
        response = self.client.post(
            f'/api/businesses/{self.business_b.pk}/inventory/screenshot-import/',
            {'images': [self.image()]},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(self.url, {'images': [self.image()]}, format='multipart').status_code, status.HTTP_401_UNAUTHORIZED)
        generate.assert_not_called()
