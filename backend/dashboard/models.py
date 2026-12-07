from django.db import models


class Casting(models.Model):
    class Status(models.TextChoices):
        CASTING = "Casting", "Casting"
        COMPLETED = "Completed", "Completed"

    serial = models.CharField(max_length=32, unique=True, blank=True)
    design = models.CharField(max_length=120)
    gross_weight = models.DecimalField(max_digits=9, decimal_places=3)
    stone_count = models.PositiveIntegerField(default=0)
    stone_weight = models.DecimalField(max_digits=9, decimal_places=3, default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.CASTING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def save(self, *args, **kwargs):
        if not self.serial:
            from django.utils import timezone
            year = timezone.localdate().year
            prefix = f"CST-{year}-"
            last = Casting.objects.filter(serial__startswith=prefix).order_by("-serial").first()
            number = int(last.serial.rsplit("-", 1)[-1]) + 1 if last else 1
            self.serial = f"{prefix}{number:04d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.serial} · {self.design}"


class CastingStone(models.Model):
    casting = models.ForeignKey(Casting, on_delete=models.CASCADE, related_name="stones")
    stone_type = models.CharField(max_length=80)
    quantity = models.PositiveIntegerField(default=1)
    weight = models.DecimalField(max_digits=9, decimal_places=3)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.stone_type} · {self.weight} ct"


class StoneType(models.Model):
    name = models.CharField(max_length=80, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class CastingOrder(models.Model):
<<<<<<< HEAD
    order_number = models.CharField(max_length=32, unique=True, blank=True)
    customer_name = models.CharField(max_length=120, blank=True)
=======
    class Status(models.TextChoices):
        PENDING = "Pending", "Pending"
        COMPLETED = "Completed", "Completed"

    order_number = models.CharField(max_length=32, unique=True, blank=True)
    customer_name = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
>>>>>>> 02957726eb3054b98dcade068a9f58d138c3fa8a
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def save(self, *args, **kwargs):
        if not self.order_number:
            from django.utils import timezone
            year = timezone.localdate().year
            prefix = f"ORD-{year}-"
            last = CastingOrder.objects.filter(order_number__startswith=prefix).order_by("-order_number").first()
            number = int(last.order_number.rsplit("-", 1)[-1]) + 1 if last else 1
            self.order_number = f"{prefix}{number:04d}"
        super().save(*args, **kwargs)


class CastingOrderItem(models.Model):
    order = models.ForeignKey(CastingOrder, on_delete=models.CASCADE, related_name="items")
    casting = models.ForeignKey(Casting, on_delete=models.CASCADE, related_name="orders")
    piece_quantity = models.PositiveIntegerField(default=1)
    weight_per_piece = models.DecimalField(max_digits=9, decimal_places=3, default=0)
    weight_total = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    stone_requirements = models.JSONField(default=list)


class InventoryItem(models.Model):
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=40, default="Metal")
    quantity = models.DecimalField(max_digits=10, decimal_places=3)
    unit = models.CharField(max_length=12, default="g")
    reorder_level = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.quantity} {self.unit})"


class AuditEntry(models.Model):
    action = models.CharField(max_length=120)
    detail = models.CharField(max_length=240, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
