"""Extract inventory products from WhatsApp catalog screenshots or price-list photos using Gemini."""
import base64
import json
import logging
import re
from decimal import Decimal, InvalidOperation
from io import BytesIO

from django.conf import settings
from PIL import Image, UnidentifiedImageError

from ai_insights.gemini import GeminiRateLimitError, generate_content, response_text

logger = logging.getLogger(__name__)

MAX_IMAGES = 8
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_TOTAL_BYTES = 25 * 1024 * 1024
MAX_PRODUCTS = 300
ALLOWED_FORMATS = {'JPEG': 'image/jpeg', 'PNG': 'image/png', 'WEBP': 'image/webp'}

EXTRACTION_PROMPT = '''You are reading screenshots of a WhatsApp Business catalog, or photos of a price list, notebook, or product shelf, for a small business in Nigeria.
List every distinct product or service that is visible in the images.

Return ONLY JSON in this shape:
{"products": [{"product_name": "", "selling_price": "", "description": "", "category": "", "qty_in_stock": null, "image_index": 0, "image_box": [0, 0, 0, 0]}]}

Rules:
- product_name: the item name exactly as written. Skip items with no readable name.
- selling_price: the price exactly as written next to the item, for example "₦18,500". If no price is visible for an item, use null. Never guess, estimate, or invent a price.
- If an item shows a crossed-out old price and a new price, use the new (current) price.
- description: the item description if one is visible, otherwise "".
- category: the catalog collection or category name if one is visible, otherwise "".
- qty_in_stock: the stock quantity only if it is explicitly written for that item, otherwise null. Do not guess.
- The same product may appear in more than one screenshot because screenshots overlap. List each product once.
- Ignore buttons, menus, phone status bars, business profile details, and other text that is not a product.
- If no products are visible, return {"products": []}.
- image_index: the 0-based index of the uploaded image that shows this product's photo. The first uploaded image is 0.
- image_box: the product photo itself, not the whole screenshot, as [ymin, xmin, ymax, xmax] with each value from 0 to 1000 relative to that image. If the product has no visible photo, use null for both image_index and image_box.
'''


class ScreenshotImportError(Exception):
    def __init__(self, detail, status_code=400, code='invalid_request'):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code
        self.code = code


def _clean_text(value, limit):
    if value is None or isinstance(value, (dict, list, bool)):
        return ''
    text = re.sub(r'\s+', ' ', str(value)).strip()
    return text[:limit]


def parse_price(value):
    """Return a non-negative price as a string with 2 decimals, or None when no price is readable."""
    if value is None or isinstance(value, (bool, dict, list)):
        return None
    if isinstance(value, (int, float, Decimal)):
        try:
            number = Decimal(str(value))
        except InvalidOperation:
            return None
        if not number.is_finite() or number < 0 or number >= Decimal('10000000000'):
            return None
        return str(number.quantize(Decimal('0.01')))

    text = str(value).strip()
    if not text:
        return None
    # Drop currency words/symbols and spaces, keep digits and separators.
    text = re.sub(r'(?i)(ngn|naira|usd|\bn\b)', '', text)
    text = text.replace('\u20a6', '').replace(' ', '').replace('\u00a0', '')
    match = re.search(r'\d[\d.,]*', text)
    if not match or '-' in text[:match.start()]:
        return None
    number_text = match.group(0).rstrip('.,')

    if ',' in number_text and '.' in number_text:
        if number_text.rfind(',') > number_text.rfind('.'):
            # 18.500,00 -> European style
            number_text = number_text.replace('.', '').replace(',', '.')
        else:
            # 18,500.00
            number_text = number_text.replace(',', '')
    elif ',' in number_text:
        parts = number_text.split(',')
        if len(parts) == 2 and len(parts[1]) != 3:
            number_text = number_text.replace(',', '.')  # decimal comma, e.g. 1500,50
        else:
            number_text = number_text.replace(',', '')  # thousands, e.g. 18,500 or 1,250,000
    elif '.' in number_text:
        parts = number_text.split('.')
        if len(parts) > 2 or (len(parts) == 2 and len(parts[1]) == 3 and len(parts[0]) <= 3):
            number_text = number_text.replace('.', '')  # thousands dot, e.g. 18.500 or 1.250.000
    try:
        number = Decimal(number_text)
    except InvalidOperation:
        return None
    if not number.is_finite() or number < 0 or number >= Decimal('10000000000'):
        return None
    return str(number.quantize(Decimal('0.01')))


def parse_quantity(value):
    if value is None or isinstance(value, (bool, dict, list)):
        return None
    if isinstance(value, (int, float)):
        quantity = int(value)
    else:
        match = re.search(r'\d+', str(value).replace(',', ''))
        if not match:
            return None
        quantity = int(match.group(0))
    if quantity < 0 or quantity > 1_000_000:
        return None
    return quantity


def _dedupe_key(name):
    return re.sub(r'[^\w]+', ' ', name.casefold()).strip()


def normalize_products(payload):
    """Validate Gemini output and return a clean, de-duplicated product list."""
    if isinstance(payload, dict):
        entries = payload.get('products', payload.get('items', []))
    else:
        entries = payload
    if not isinstance(entries, list):
        return []

    products = []
    seen = {}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        name = _clean_text(entry.get('product_name', entry.get('name', entry.get('title'))), 255)
        if not name:
            continue
        price = parse_price(entry.get('selling_price', entry.get('price')))
        description = _clean_text(entry.get('description'), 2000)
        category = _clean_text(entry.get('category'), 100)
        quantity = parse_quantity(entry.get('qty_in_stock', entry.get('quantity')))
        key = _dedupe_key(name)
        if not key:
            continue
        if key in seen:
            existing = seen[key]
            # Fill gaps from the duplicate (overlapping screenshots may cut off a price or description).
            if existing['selling_price'] is None and price is not None:
                existing['selling_price'] = price
            if not existing['description'] and description:
                existing['description'] = description
            if not existing['category'] and category:
                existing['category'] = category
            if existing['qty_in_stock'] is None and quantity is not None:
                existing['qty_in_stock'] = quantity
            if not existing.get('image_box') and entry.get('image_box'):
                existing['image_box'] = entry.get('image_box')
                existing['image_index'] = entry.get('image_index')
            continue
        product = {
            'product_name': name,
            'selling_price': price,
            'description': description,
            'category': category,
            'qty_in_stock': quantity,
            'image_index': entry.get('image_index'),
            'image_box': entry.get('image_box'),
        }
        seen[key] = product
        products.append(product)
        if len(products) >= MAX_PRODUCTS:
            break
    return products


def _parse_model_json(text):
    cleaned = (text or '').strip()
    if cleaned.startswith('```'):
        cleaned = re.sub(r'^```(?:json)?\s*', '', cleaned)
        cleaned = re.sub(r'\s*```$', '', cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r'[\[{].*[\]}]', cleaned, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError:
                pass
    raise ScreenshotImportError(
        'Vendari could not read the products in these images. Try clearer screenshots.',
        status_code=502,
        code='unreadable_response',
    )


def validate_images(files):
    if not files:
        raise ScreenshotImportError('Choose at least one screenshot or photo.', code='no_images')
    if len(files) > MAX_IMAGES:
        raise ScreenshotImportError(f'You can upload up to {MAX_IMAGES} images at a time.', code='too_many_images')
    total = 0
    images = []
    for upload in files:
        name = getattr(upload, 'name', 'image') or 'image'
        size = getattr(upload, 'size', 0) or 0
        if size > MAX_IMAGE_BYTES:
            raise ScreenshotImportError(f'"{name}" is larger than 5 MB. Use a smaller image.', code='image_too_large')
        total += size
        if total > MAX_TOTAL_BYTES:
            raise ScreenshotImportError('The images are too large together. Upload fewer images at a time.', code='images_too_large')
        data = upload.read()
        if not data:
            raise ScreenshotImportError(f'"{name}" is empty.', code='invalid_image')
        try:
            with Image.open(BytesIO(data)) as image:
                image_format = image.format
                image.verify()
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
            raise ScreenshotImportError(
                f'"{name}" is not a supported image. Use JPG, PNG, or WEBP screenshots.',
                code='unsupported_file',
            )
        if image_format not in ALLOWED_FORMATS:
            raise ScreenshotImportError(
                f'"{name}" is not a supported image. Use JPG, PNG, or WEBP screenshots.',
                code='unsupported_file',
            )
        images.append((ALLOWED_FORMATS[image_format], data))
    return images



def _box_values(box):
    if not isinstance(box, (list, tuple)) or len(box) != 4:
        return None
    values = []
    for value in box:
        try:
            number = float(value)
        except (TypeError, ValueError):
            return None
        if not number == number:
            return None
        values.append(number)
    ymin, xmin, ymax, xmax = values
    if ymax <= ymin or xmax <= xmin:
        return None
    return ymin, xmin, ymax, xmax


def attach_product_images(products, images):
    """Crop each product photo out of the uploaded screenshots and return it as a JPEG data URL."""
    opened = []
    for _mime, data in images:
        try:
            image = Image.open(BytesIO(data))
            image.load()
            if image.mode not in ('RGB', 'L'):
                image = image.convert('RGB')
            elif image.mode == 'L':
                image = image.convert('RGB')
            opened.append(image)
        except (UnidentifiedImageError, OSError, ValueError):
            opened.append(None)

    for product in products:
        box = _box_values(product.pop('image_box', None))
        index = product.pop('image_index', None)
        product['image'] = None
        try:
            index = int(index)
        except (TypeError, ValueError):
            index = 0 if len(opened) == 1 else None
        if box is None or index is None or index < 0 or index >= len(opened) or opened[index] is None:
            if len(products) == 1 and len(opened) == 1 and opened[0] is not None and box is None:
                source = opened[0]
                crop = source
            else:
                continue
        else:
            source = opened[index]
            width, height = source.size
            # Values may be 0-1000, or already 0-1.
            scale = 1000 if max(box) > 1.5 else 1
            ymin, xmin, ymax, xmax = [value / scale for value in box]
            left = max(0, min(width - 1, int(xmin * width)))
            top = max(0, min(height - 1, int(ymin * height)))
            right = max(left + 1, min(width, int(xmax * width)))
            bottom = max(top + 1, min(height, int(ymax * height)))
            if right - left < 8 or bottom - top < 8:
                continue
            crop = source.crop((left, top, right, bottom))
        crop = crop.copy()
        crop.thumbnail((900, 900))
        buffer = BytesIO()
        crop.save(buffer, format='JPEG', quality=85)
        product['image'] = 'data:image/jpeg;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii')
    for image in opened:
        if image is not None:
            image.close()
    return products

def extract_products_from_images(files):
    if not getattr(settings, 'GEMINI_API_KEY', ''):
        raise ScreenshotImportError(
            'Screenshot import is not available right now because AI reading is not set up. You can still import from a CSV or JSON file.',
            status_code=503,
            code='gemini_not_configured',
        )
    images = validate_images(files)
    parts = [
        {'inline_data': {'mime_type': mime, 'data': data}}
        for mime, data in images
    ]
    parts.append({'text': EXTRACTION_PROMPT})
    try:
        response = generate_content(
            [{'role': 'user', 'parts': parts}],
            response_mime_type='application/json',
        )
    except GeminiRateLimitError as error:
        raise ScreenshotImportError(
            'The AI reader is busy right now. Please try again in a moment.',
            status_code=503,
            code='gemini_busy',
        ) from error
    except Exception as error:
        logger.warning('Screenshot import Gemini call failed: %s: %s', type(error).__name__, error)
        status = getattr(error, 'code', None) or getattr(error, 'status_code', None)
        if status in (401, 403):
            raise ScreenshotImportError(
                'Screenshot import is not available right now because AI reading is not set up correctly.',
                status_code=503,
                code='gemini_not_configured',
            ) from error
        raise ScreenshotImportError(
            'The AI reader could not process these images. Please try again.',
            status_code=502,
            code='gemini_failed',
        ) from error
    products = normalize_products(_parse_model_json(response_text(response)))
    return attach_product_images(products, images)
