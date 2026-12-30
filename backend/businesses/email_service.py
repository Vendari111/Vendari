import logging

from django.conf import settings

from notifications.models import Notification
from vendari_api.email_templates import send_branded_email


logger = logging.getLogger(__name__)


def _dashboard_url(path):
    return f'{getattr(settings, "DASHBOARD_URL", "").rstrip("/")}{path}'


def _business_recipient_email(business):
    owner_email = str(getattr(getattr(business, 'owner', None), 'email', '') or '').strip()
    if owner_email:
        return owner_email
    return str(getattr(business, 'email', '') or '').strip()


def send_storefront_published_email(user_email, business_name, storefront_url):
    return send_branded_email(
        user_email,
        f'{business_name} is open for business',
        'Your Vendari storefront is live and ready to share with customers.',
        'Your storefront is live',
        [
            f'{business_name} now has a public storefront customers can browse and share.',
            'Before you promote it, check product names, prices, stock, delivery details, and contact information. You can update your storefront at any time from your dashboard.',
        ],
        details=(('Storefront', storefront_url),),
        action_label='Manage your storefront',
        action_url=_dashboard_url('/dashboard/storefront'),
        eyebrow='A NEW WAY TO REACH CUSTOMERS',
    )


def send_team_invite_email(recipient_email, business_name, role, code):
    invite_url = f'{_dashboard_url("/accept-invite")}?token={code}'
    return send_branded_email(
        recipient_email,
        f'You have been invited to {business_name} on Vendari',
        f'Join {business_name} on Vendari as a {role}.',
        f'You are invited to {business_name}',
        [
            'A business owner invited you to work in their Vendari workspace.',
            'Use the invited email address when you accept. New members can create a password; existing members can sign in. This invitation expires in seven days and can only be used once.',
        ],
        details=(('Workspace role', role.title()), ('Invitation code', code)),
        action_label='Accept invitation',
        action_url=invite_url,
        eyebrow='TEAM INVITATION',
    )


def send_storefront_sale_email(business, order):
    recipient_email = getattr(business.owner, 'email', '')
    if not recipient_email:
        return False
    try:
        items = list(order.line_items.select_related('inventory_item').all())
        item_summary = ', '.join(
            f'{line.inventory_item.product_name} × {line.quantity}'
            for line in items
        ) or 'Item details are available in your orders.'
        delivery_mode = str(getattr(order, 'delivery_option', '') or 'pickup').lower()
        if delivery_mode == 'delivery':
            delivery_summary = f'Delivery · {order.customer_address or "Address not provided"}'
        elif delivery_mode == 'pickup':
            delivery_summary = f'Pickup · {order.customer_address or "Arrange collection with the customer"}'
        else:
            delivery_summary = delivery_mode.title() or 'Checkout'

        Notification.objects.create(
            business=business,
            title=f'New storefront order #{order.pk}',
            message=f'Customer {order.customer_name} placed an order for {business.name}. {delivery_summary}',
            link='/dashboard/storefront/orders',
        )
        return send_branded_email(
            recipient_email,
            f'Payment confirmed for order #{order.pk}',
            f'A storefront order for {business.name} has been paid.',
            'A customer order is paid',
            [
                f'A customer payment for {business.name} was confirmed. Review the order and coordinate fulfilment from your dashboard.',
            ],
            details=(
                ('Order', f'#{order.pk}'),
                ('Customer', f'{order.customer_name} · {order.customer_phone}'),
                ('Items', item_summary),
                ('Fulfilment', delivery_summary),
                ('Order total', f'₦{order.total:,.2f}'),
                ('Payout', 'Pending'),
            ),
            action_label='Review this order',
            action_url=_dashboard_url('/dashboard/storefront/orders'),
            eyebrow='STOREFRONT ORDER',
        )
    except Exception:
        logger.exception('[STOREFRONT_SALE_EMAIL] Failed for order=%s', getattr(order, 'pk', None))
        return False


def send_sale_recorded_email(sale):
    business = sale.business
    recipient_email = _business_recipient_email(business)
    if not recipient_email or sale.storefront_order_id:
        return False

    customer_name = getattr(sale.customer, 'name', '') if sale.customer_id else ''
    details = [
        ('Sale', f'#{sale.pk}'),
        ('Item', f'{sale.product_name} × {sale.quantity}'),
        ('Total', f'₦{sale.total:,.2f}'),
        ('Payment method', sale.payment_method.replace('_', ' ').title()),
    ]
    if customer_name:
        details.append(('Customer', customer_name))

    return send_branded_email(
        recipient_email,
        f'Sale #{sale.pk} recorded for {business.name}',
        f'{sale.product_name} × {sale.quantity} was recorded in your business.',
        'A new sale has been recorded',
        [
            f'A sale was added to {business.name}. Your inventory and sales history have been updated.',
        ],
        details=details,
        action_label='View sales',
        action_url=_dashboard_url('/dashboard/sales'),
        eyebrow='SALES ACTIVITY',
        background=True,
    )


def send_expense_recorded_email(expense):
    business = expense.business
    recipient_email = _business_recipient_email(business)
    if not recipient_email:
        return False

    details = [
        ('Expense', f'#{expense.pk}'),
        ('Category', str(expense.category or 'General').title()),
        ('Amount', f'₦{expense.amount:,.2f}'),
        ('Payment method', str(expense.payment_method or 'Other').replace('_', ' ').title()),
        ('Date', expense.date.isoformat() if getattr(expense, 'date', None) else 'Today'),
    ]
    if getattr(expense, 'description', ''):
        details.append(('Note', str(expense.description).strip()[:160]))

    return send_branded_email(
        recipient_email,
        f'Expense #{expense.pk} recorded for {business.name}',
        f'{expense.category} (₦{expense.amount:,.2f}) was logged in your business.',
        'A new expense has been recorded',
        [
            f'An expense was added to {business.name}. Your profit and expense records have been updated.',
        ],
        details=details,
        action_label='View expenses',
        action_url=_dashboard_url('/dashboard/expenses'),
        eyebrow='EXPENSE ACTIVITY',
        background=True,
    )


def send_customer_created_email(customer):
    business = customer.business
    recipient_email = _business_recipient_email(business)
    if not recipient_email:
        return False

    details = [
        ('Customer', customer.name),
        ('Phone', customer.phone or 'Not provided'),
    ]
    if getattr(customer, 'email', ''):
        details.append(('Email', customer.email))

    return send_branded_email(
        recipient_email,
        f'New customer added to {business.name}',
        f'{customer.name} was added to your customer list.',
        'A new customer was added',
        [
            f'{customer.name} has been added to {business.name}. You can now link sales, invoices, and reminders to this customer.',
        ],
        details=details,
        action_label='View customers',
        action_url=_dashboard_url('/dashboard/customers'),
        eyebrow='CUSTOMER ACTIVITY',
        background=True,
    )


def send_invoice_created_email(invoice):
    recipient_email = getattr(invoice.business.owner, 'email', '')
    if not recipient_email:
        return False
    customer_name = invoice.customer.name if invoice.customer_id else 'No customer selected'
    return send_branded_email(
        recipient_email,
        f'{invoice.doc_type.title()} {invoice.doc_number} created',
        f'{invoice.doc_type.title()} {invoice.doc_number} was created for {invoice.business.name}.',
        f'{invoice.doc_type.title()} created',
        ['A new business document is ready. Review the details and share it with the customer when appropriate.'],
        details=(
            ('Document', invoice.doc_number),
            ('Customer', customer_name),
            ('Status', invoice.status.title()),
            ('Total', f'₦{invoice.total:,.2f}'),
            ('Due date', invoice.due_date.isoformat() if invoice.due_date else 'Not set'),
        ),
        action_label='View invoices',
        action_url=_dashboard_url('/dashboard/invoices'),
        eyebrow='INVOICE ACTIVITY',
    )


def send_invoice_paid_email(invoice):
    recipient_email = getattr(invoice.business.owner, 'email', '')
    if not recipient_email:
        return False
    customer_name = invoice.customer.name if invoice.customer_id else 'Customer'
    return send_branded_email(
        recipient_email,
        f'Payment received for {invoice.doc_number}',
        f'{customer_name} paid {invoice.doc_number}.',
        'An invoice has been paid',
        ['A payment was recorded against this invoice. The updated status is available in your invoice list.'],
        details=(
            ('Invoice', invoice.doc_number),
            ('Customer', customer_name),
            ('Amount', f'₦{invoice.total:,.2f}'),
            ('Status', 'Paid'),
        ),
        action_label='Open invoice activity',
        action_url=_dashboard_url('/dashboard/invoices'),
        eyebrow='PAYMENT RECEIVED',
    )
