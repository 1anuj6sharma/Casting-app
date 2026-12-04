from django.db import migrations


def seed_stone_types(apps, schema_editor):
    CastingStone = apps.get_model("dashboard", "CastingStone")
    StoneType = apps.get_model("dashboard", "StoneType")
    seen = set()
    for raw_name in CastingStone.objects.values_list("stone_type", flat=True).distinct():
        name = raw_name.strip()
        if name and name.casefold() not in seen:
            seen.add(name.casefold())
            StoneType.objects.get_or_create(name=name)


class Migration(migrations.Migration):
    dependencies = [("dashboard", "0014_stonetype")]

    operations = [migrations.RunPython(seed_stone_types, migrations.RunPython.noop)]
