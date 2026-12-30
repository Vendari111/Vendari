from django.db import transaction
from rest_framework import serializers

from businesses.email_service import send_expense_recorded_email

from .models import Expense


class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Expense
        fields = '__all__'
        read_only_fields = ('business',)

    def create(self, validated_data):
        expense = super().create(validated_data)
        transaction.on_commit(lambda: send_expense_recorded_email(expense))
        return expense