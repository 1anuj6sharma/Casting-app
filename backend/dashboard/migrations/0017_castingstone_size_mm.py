from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("dashboard", "0016_castingorder_status"),
    ]

    operations = [
        migrations.AddField(
            model_name="castingstone",
            name="size_mm",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=5, null=True),
        ),
    ]
