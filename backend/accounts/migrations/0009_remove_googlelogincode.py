from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('accounts', '0008_googlelogincode'),
    ]

    operations = [
        migrations.DeleteModel(
            name='GoogleLoginCode',
        ),
    ]
