from django.contrib import admin

from .models import AuditEntry, Casting, CastingStone, InventoryItem


class CastingStoneInline(admin.TabularInline):
    model = CastingStone
    extra = 0


@admin.register(Casting)
class CastingAdmin(admin.ModelAdmin):
    inlines = (CastingStoneInline,)
    list_display = ("serial", "design", "gross_weight", "stone_weight", "status", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("serial", "design")


@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "quantity", "unit", "reorder_level")
    list_filter = ("category",)
    search_fields = ("name",)


@admin.register(AuditEntry)
class AuditEntryAdmin(admin.ModelAdmin):
    list_display = ("action", "detail", "created_at")
    readonly_fields = ("action", "detail", "created_at")
