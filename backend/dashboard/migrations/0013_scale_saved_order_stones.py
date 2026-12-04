from decimal import Decimal, ROUND_HALF_UP

from django.db import migrations


def scale_saved_order_stones(apps, schema_editor):
    OrderItem = apps.get_model("dashboard", "CastingOrderItem")
    for item in OrderItem.objects.select_related("casting").iterator():
        base_weight = item.casting.gross_weight
        if not base_weight or not item.piece_quantity:
            continue
        scaled = []
        for stone in item.stone_requirements:
            quantity = (Decimal(stone["quantity"]) * item.weight_per_piece * item.piece_quantity / base_weight).quantize(
                Decimal("1"), rounding=ROUND_HALF_UP
            )
            if quantity > 0:
                scaled.append({"type": stone["type"], "quantity": int(quantity)})
        item.stone_requirements = scaled
        item.save(update_fields=["stone_requirements"])


class Migration(migrations.Migration):
    dependencies = [("dashboard", "0012_backfill_order_weight_per_piece")]

    operations = [migrations.RunPython(scale_saved_order_stones, migrations.RunPython.noop)]
