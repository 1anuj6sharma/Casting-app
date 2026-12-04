from django.db import migrations


def backfill_weight_per_piece(apps, schema_editor):
    OrderItem = apps.get_model("dashboard", "CastingOrderItem")
    for item in OrderItem.objects.filter(weight_per_piece=0).iterator():
        if item.piece_quantity:
            item.weight_per_piece = item.weight_total / item.piece_quantity
            item.save(update_fields=["weight_per_piece"])


class Migration(migrations.Migration):
    dependencies = [("dashboard", "0011_castingorderitem_weight_per_piece")]

    operations = [migrations.RunPython(backfill_weight_per_piece, migrations.RunPython.noop)]
