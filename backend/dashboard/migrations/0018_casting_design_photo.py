from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("dashboard", "0017_castingstone_size_mm"),
    ]

    operations = [
        migrations.AddField(
            model_name="casting",
            name="design_photo",
            field=models.FileField(blank=True, upload_to="design-photos/"),
        ),
    ]
