import json
import hmac
import mimetypes
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.http import FileResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .models import AuditEntry, Casting, CastingOrder, CastingOrderItem, CastingStone, InventoryItem, StoneType


def _dashboard_login_credentials():
    """Read local .env login values per attempt so edits apply without a restart."""
    credentials = {}
    env_path = settings.BASE_DIR.parent / ".env"
    try:
        for line in env_path.read_text(encoding="utf-8-sig").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            if key in {"DASHBOARD_LOGIN_EMAIL", "DASHBOARD_LOGIN_PASSWORD"}:
                credentials[key] = value.strip().strip('"').strip("'")
    except OSError:
        pass

    email = credentials.get("DASHBOARD_LOGIN_EMAIL", settings.DASHBOARD_LOGIN_EMAIL)
    password = credentials.get("DASHBOARD_LOGIN_PASSWORD", settings.DASHBOARD_LOGIN_PASSWORD)
    return email.strip().casefold(), password


@csrf_exempt
@require_http_methods(["POST"])
def sign_in(request):
    login_email, login_password = _dashboard_login_credentials()
    if not login_email or not login_password:
        return JsonResponse({"error": "Sign-in is not configured. Add DASHBOARD_LOGIN_EMAIL and DASHBOARD_LOGIN_PASSWORD to .env."}, status=503)
    try:
        data = _body(request)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    email = str(data.get("email", "")).strip().casefold()
    password = str(data.get("password", ""))
    email_matches = hmac.compare_digest(email, login_email)
    password_matches = hmac.compare_digest(password, login_password)
    if not (email_matches and password_matches):
        return JsonResponse({"error": "Invalid email or password."}, status=401)

    request.session.flush()
    request.session["dashboard_authenticated"] = True
    return JsonResponse({"authenticated": True})


@require_http_methods(["GET"])
def sign_in_status(request):
    return JsonResponse({"authenticated": bool(request.session.get("dashboard_authenticated"))})


@csrf_exempt
@require_http_methods(["POST"])
def sign_out(request):
    request.session.flush()
    return JsonResponse({"authenticated": False})


def _casting_data(item):
    return {
        "id": item.id, "serial": item.serial, "design": item.design,
        "gross_weight": str(item.gross_weight), "stone_count": item.stone_count,
        "stone_weight": str(item.stone_weight), "status": item.status,
        "photo_url": f"/api/castings/{item.id}/photo/" if item.design_photo else "",
        "stones": [{"id": stone.id, "type": stone.stone_type, "size_mm": str(stone.size_mm) if stone.size_mm is not None else "", "quantity": stone.quantity, "weight": str(stone.weight)}
                   for stone in item.stones.all()],
        "created_at": item.created_at.isoformat(),
    }


@require_http_methods(["GET"])
def casting_photo(request, casting_id):
    try:
        item = Casting.objects.get(pk=casting_id)
    except Casting.DoesNotExist:
        return JsonResponse({"error": "Casting not found."}, status=404)
    if not item.design_photo:
        return JsonResponse({"error": "No design photo is saved for this casting."}, status=404)
    response = FileResponse(
        item.design_photo.open("rb"),
        content_type=mimetypes.guess_type(item.design_photo.name)[0] or "application/octet-stream",
    )
    response["Cache-Control"] = "private, max-age=3600"
    response["X-Content-Type-Options"] = "nosniff"
    return response


def _order_data(order):
    items = []
    totals = {}
    for item in order.items.select_related("casting").all():
        required_stones = []
        for stone in item.stone_requirements:
            total_quantity = stone["quantity"]
            required_stones.append({"type": stone["type"], "quantity": total_quantity})
            totals[stone["type"]] = totals.get(stone["type"], 0) + total_quantity
        items.append({
            "casting_id": item.casting_id,
            "serial": item.casting.serial,
            "design": item.casting.design,
            "piece_quantity": item.piece_quantity,
            "weight_per_piece": str(item.weight_per_piece),
            "weight_total": str(item.weight_total),
            "stones": required_stones,
        })
    return {
        "id": order.id,
        "order_number": order.order_number,
        "customer_name": order.customer_name,
        "status": order.status,
        "created_at": order.created_at.isoformat(),
        "items": items,
        "stone_totals": [{"type": name, "quantity": quantity} for name, quantity in totals.items()],
        "weight_total": str(sum((Decimal(item["weight_total"]) for item in items), Decimal("0"))),
    }


def _sync_casting_statuses(casting_ids):
    ids = list(set(casting_ids))
    if not ids:
        return
    pending_ids = set(
        CastingOrderItem.objects.filter(
            casting_id__in=ids,
            order__status=CastingOrder.Status.PENDING,
        ).values_list("casting_id", flat=True)
    )
    completed_ids = set(
        CastingOrderItem.objects.filter(
            casting_id__in=ids,
            order__status=CastingOrder.Status.COMPLETED,
        ).values_list("casting_id", flat=True)
    )
    for casting in Casting.objects.filter(id__in=ids):
        next_status = (
            Casting.Status.COMPLETED
            if casting.id in completed_ids and casting.id not in pending_ids
            else Casting.Status.CASTING
        )
        if casting.status != next_status:
            casting.status = next_status
            casting.save(update_fields=["status"])


def _body(request):
    try:
        return json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise ValueError("Request body must be valid JSON.")


def _casting_payload(request):
    if request.content_type == "multipart/form-data":
        data = request.POST.dict()
        if data.get("stones"):
            data["stones"] = json.loads(data["stones"])
        return data
    return _body(request)


def _validate_design_photo(photo):
    if photo is None:
        return None
    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}
    if Path(photo.name).suffix.lower() not in allowed_extensions or not (photo.content_type or "").startswith("image/"):
        return "Choose a JPG, PNG, WebP, GIF, or BMP image."
    if photo.size > 10 * 1024 * 1024:
        return "Design photos must be 10 MB or smaller."
    return None


@require_http_methods(["GET"])
def dashboard_summary(request):
    today = timezone.localdate()
    today_castings = Casting.objects.filter(created_at__date=today)
    return JsonResponse({
        "metrics": {
            "total_castings": Casting.objects.count(),
            "total_orders": CastingOrder.objects.count(),
            "pending_orders": CastingOrder.objects.filter(status=CastingOrder.Status.PENDING).count(),
            "completed_orders": CastingOrder.objects.filter(status=CastingOrder.Status.COMPLETED).count(),
            "completed_castings": Casting.objects.filter(status=Casting.Status.COMPLETED).count(),
            "pieces_today": today_castings.count(),
            "metal_cast_today": str(today_castings.aggregate(total=Sum("gross_weight"))["total"] or Decimal("0")),
            "stone_weight_today": str(today_castings.aggregate(total=Sum("stone_weight"))["total"] or Decimal("0")),
            "in_casting": Casting.objects.filter(status=Casting.Status.CASTING).count(),
        },
        "recent_castings": [_casting_data(item) for item in Casting.objects.all()[:50]],
        "inventory": [{"id": item.id, "name": item.name, "category": item.category,
                       "quantity": str(item.quantity), "unit": item.unit,
                       "reorder_level": str(item.reorder_level)} for item in InventoryItem.objects.all()],
        "recent_audit": [{"id": entry.id, "action": entry.action, "detail": entry.detail,
                          "created_at": entry.created_at.isoformat()} for entry in AuditEntry.objects.all()[:30]],
    })


@csrf_exempt
@require_http_methods(["GET", "POST"])
def castings(request):
    if request.method == "GET":
        query = request.GET.get("q", "").strip()
        items = Casting.objects.all()
        if query:
            from django.db.models import Q
            items = items.filter(Q(serial__icontains=query) | Q(design__icontains=query))
        if request.GET.get("with_stones") == "1":
            items = items.filter(stone_count__gt=0)
        if request.GET.get("today") == "1":
            items = items.filter(created_at__date=timezone.localdate())
        return JsonResponse({"castings": [_casting_data(item) for item in items[:100]]})
    try:
        data = _casting_payload(request)
        design_photo = request.FILES.get("design_photo")
        photo_error = _validate_design_photo(design_photo)
        if photo_error:
            return JsonResponse({"error": photo_error}, status=400)
        design = str(data.get("design", "")).strip()
        serial = str(data.get("serial", "")).strip()
        if not design:
            return JsonResponse({"error": "Design is required."}, status=400)
        if len(serial) > 32:
            return JsonResponse({"error": "Serial number must be 32 characters or fewer."}, status=400)
        if serial and Casting.objects.filter(serial=serial).exists():
            return JsonResponse({"error": "That serial number is already in use."}, status=400)
        gross = Decimal(str(data.get("gross_weight", "")))
        stone_rows = data.get("stones")
        if stone_rows is not None:
            if not isinstance(stone_rows, list):
                return JsonResponse({"error": "Stone details must be a list."}, status=400)
            normalized_stones = []
            for stone in stone_rows:
                if not isinstance(stone, dict):
                    return JsonResponse({"error": "Each stone needs a type and weight."}, status=400)
                stone_type = str(stone.get("type", "")).strip()
                stone_weight = Decimal(str(stone.get("weight", "0") or "0"))
                size_mm = Decimal(str(stone["size_mm"])) if stone.get("size_mm") not in (None, "") else None
                quantity = int(stone.get("quantity", 1))
                if not stone_type or stone_weight < 0 or quantity <= 0 or (size_mm is not None and size_mm <= 0):
                    return JsonResponse({"error": "Enter a type, positive quantity and non-negative weight for every stone type."}, status=400)
                normalized_stones.append({"stone_type": stone_type, "size_mm": size_mm, "quantity": quantity, "weight": stone_weight})
            count = sum(stone["quantity"] for stone in normalized_stones)
            stones = sum((stone["weight"] for stone in normalized_stones), Decimal("0"))
        else:
            normalized_stones = []
            stones = Decimal(str(data.get("stone_weight", "0") or "0"))
            count = int(data.get("stone_count", 0) or 0)
        if gross <= 0 or stones < 0 or count < 0:
            return JsonResponse({"error": "Weight must be positive and stone values cannot be negative."}, status=400)
        item = Casting.objects.create(serial=serial, design=design, gross_weight=gross,
                                      stone_count=count, stone_weight=stones,
                                      status=data.get("status", Casting.Status.CASTING),
                                      design_photo=design_photo)
        if normalized_stones:
            CastingStone.objects.bulk_create([
                CastingStone(casting=item, stone_type=stone["stone_type"], size_mm=stone["size_mm"], quantity=stone["quantity"], weight=stone["weight"])
                for stone in normalized_stones
            ])
        AuditEntry.objects.create(action="Casting created", detail=f"{item.serial} · {item.design}")
        return JsonResponse({"casting": _casting_data(item)}, status=201)
    except (ValueError, InvalidOperation, TypeError):
        return JsonResponse({"error": "Enter valid casting details and numeric weights."}, status=400)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def orders(request):
    if request.method == "GET":
        return JsonResponse({"orders": [_order_data(order) for order in CastingOrder.objects.prefetch_related("items__casting")[:100]]})
    try:
        data = _body(request)
        customer_name = str(data.get("customer_name", "")).strip()
        if not customer_name:
            return JsonResponse({"error": "Customer name is required."}, status=400)
        raw_items = data.get("items")
        if not isinstance(raw_items, list) or not raw_items:
            return JsonResponse({"error": "Select at least one casting for this order."}, status=400)
        normalized = []
        seen_castings = set()
        for row in raw_items:
            if not isinstance(row, dict):
                return JsonResponse({"error": "Each order item must include a casting and quantity."}, status=400)
            casting_id = int(row.get("casting_id"))
            quantity = int(row.get("quantity", 0))
            if quantity <= 0:
                return JsonResponse({"error": "Casting quantity must be a positive whole number."}, status=400)
            if casting_id in seen_castings:
                return JsonResponse({"error": "A casting can only be added once to an order."}, status=400)
            seen_castings.add(casting_id)
            casting = Casting.objects.get(pk=casting_id)
            weight_per_piece = Decimal(str(row.get("weight_per_piece", casting.gross_weight)))
            if weight_per_piece <= 0:
                return JsonResponse({"error": "Weight per piece must be greater than zero."}, status=400)
            base_stones = {}
            for stone in casting.stones.all():
                base_stones[stone.stone_type] = base_stones.get(stone.stone_type, 0) + stone.quantity
            requirements = []
            if casting.gross_weight > 0:
                for name, base_quantity in base_stones.items():
                    calculated = (Decimal(base_quantity) * weight_per_piece * quantity / casting.gross_weight).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
                    if calculated > 0:
                        requirements.append({"type": name, "quantity": int(calculated)})
            normalized.append((casting, quantity, weight_per_piece, requirements))
        if len(customer_name) > 120:
            return JsonResponse({"error": "Customer name must be 120 characters or fewer."}, status=400)
        with transaction.atomic():
            order = CastingOrder.objects.create(customer_name=customer_name)
            CastingOrderItem.objects.bulk_create([
                CastingOrderItem(order=order, casting=casting, piece_quantity=quantity,
                                 weight_per_piece=weight_per_piece,
                                 weight_total=weight_per_piece * quantity,
                                 stone_requirements=stones)
                for casting, quantity, weight_per_piece, stones in normalized
            ])
            _sync_casting_statuses([casting.id for casting, _, _, _ in normalized])
        AuditEntry.objects.create(action="New order created", detail=f"{order.order_number} · {len(normalized)} casting type(s)")
        return JsonResponse({"order": _order_data(order)}, status=201)
    except Casting.DoesNotExist:
        return JsonResponse({"error": "A selected casting could not be found."}, status=404)
    except (ValueError, TypeError):
        return JsonResponse({"error": "Enter valid casting and stone requirement details."}, status=400)


@csrf_exempt
@require_http_methods(["PATCH", "DELETE"])
def delete_order(request, order_id):
    try:
        order = CastingOrder.objects.get(pk=order_id)
    except CastingOrder.DoesNotExist:
        return JsonResponse({"error": "Order not found."}, status=404)
    casting_ids = list(order.items.values_list("casting_id", flat=True))
    if request.method == "DELETE":
        order_number = order.order_number
        with transaction.atomic():
            order.delete()
            _sync_casting_statuses(casting_ids)
        AuditEntry.objects.create(action="Order deleted", detail=order_number)
        return JsonResponse({"deleted": True, "id": order_id})

    try:
        data = _body(request)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    status = data.get("status", order.status)
    if status not in CastingOrder.Status.values:
        return JsonResponse({"error": "Choose a valid order status."}, status=400)
    with transaction.atomic():
        order.status = status
        order.save(update_fields=["status"])
        _sync_casting_statuses(casting_ids)
    AuditEntry.objects.create(action="Order updated", detail=f"{order.order_number} · {order.status}")
    return JsonResponse({"order": _order_data(order)})


@csrf_exempt
@require_http_methods(["PATCH", "DELETE"])
def update_casting(request, casting_id):
    if request.method == "DELETE":
        try:
            item = Casting.objects.get(pk=casting_id)
        except Casting.DoesNotExist:
            return JsonResponse({"error": "Casting not found."}, status=404)
        AuditEntry.objects.create(action="Casting deleted", detail=f"{item.serial} - {item.design}")
        item.delete()
        return JsonResponse({"deleted": True, "id": casting_id})

    try:
        data = _casting_payload(request)
        item = Casting.objects.get(pk=casting_id)
    except Casting.DoesNotExist:
        return JsonResponse({"error": "Casting not found."}, status=404)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    design_photo = request.FILES.get("design_photo")
    photo_error = _validate_design_photo(design_photo)
    if photo_error:
        return JsonResponse({"error": photo_error}, status=400)
    remove_design_photo = data.get("remove_design_photo") == "true"

    try:
        status = data.get("status", item.status)
        if status not in Casting.Status.values:
            return JsonResponse({"error": "Choose a valid casting status."}, status=400)
        serial = str(data.get("serial", item.serial)).strip()
        design = str(data.get("design", item.design)).strip()
        gross = Decimal(str(data.get("gross_weight", item.gross_weight)))
        if not design:
            return JsonResponse({"error": "Design is required."}, status=400)
        if len(serial) > 32:
            return JsonResponse({"error": "Serial number must be 32 characters or fewer."}, status=400)
        if serial and Casting.objects.filter(serial=serial).exclude(pk=item.pk).exists():
            return JsonResponse({"error": "That serial number is already in use."}, status=400)
        if gross <= 0:
            return JsonResponse({"error": "Weight must be positive."}, status=400)

        normalized_stones = []
        if "stones" in data:
            if not isinstance(data["stones"], list):
                return JsonResponse({"error": "Stone details must be a list."}, status=400)
            for stone in data["stones"]:
                if not isinstance(stone, dict):
                    return JsonResponse({"error": "Each stone needs a type and quantity."}, status=400)
                stone_type = str(stone.get("type", "")).strip()
                quantity = int(stone.get("quantity", 1))
                weight = Decimal(str(stone.get("weight", "0") or "0"))
                size_mm = Decimal(str(stone["size_mm"])) if stone.get("size_mm") not in (None, "") else None
                if not stone_type or quantity <= 0 or weight < 0 or (size_mm is not None and size_mm <= 0):
                    return JsonResponse({"error": "Enter a stone name, positive quantity and non-negative weight."}, status=400)
                normalized_stones.append({"type": stone_type, "size_mm": size_mm, "quantity": quantity, "weight": weight})

        with transaction.atomic():
            item.serial = serial
            item.design = design
            item.gross_weight = gross
            item.status = status
            if design_photo:
                item.design_photo = design_photo
            elif remove_design_photo and item.design_photo:
                item.design_photo.delete(save=False)
                item.design_photo = ""
            if "stones" in data:
                item.stone_count = sum(stone["quantity"] for stone in normalized_stones)
                item.stone_weight = sum((stone["weight"] for stone in normalized_stones), Decimal("0"))
            item.save()
            if "stones" in data:
                item.stones.all().delete()
                CastingStone.objects.bulk_create([
                    CastingStone(casting=item, stone_type=stone["type"], size_mm=stone["size_mm"], quantity=stone["quantity"], weight=stone["weight"])
                    for stone in normalized_stones
                ])
        AuditEntry.objects.create(action="Casting updated", detail=f"{item.serial} - {item.design}")
        return JsonResponse({"casting": _casting_data(item)})
    except (ValueError, InvalidOperation, TypeError):
        return JsonResponse({"error": "Enter valid casting details and numeric weights."}, status=400)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def inventory(request):
    if request.method == "GET":
        rows = [{"id": x.id, "name": x.name, "category": x.category,
                 "quantity": str(x.quantity), "unit": x.unit,
                 "reorder_level": str(x.reorder_level)} for x in InventoryItem.objects.all()]
        return JsonResponse({"inventory": rows})
    try:
        data = _body(request)
        quantity = Decimal(str(data.get("quantity", "")))
        reorder = Decimal(str(data.get("reorder_level", "0") or "0"))
        name = str(data.get("name", "")).strip()
        if not name or quantity < 0 or reorder < 0:
            return JsonResponse({"error": "Provide a name and non-negative stock values."}, status=400)
        item = InventoryItem.objects.create(name=name, category=data.get("category", "Metal"),
                                            quantity=quantity, unit=data.get("unit", "g"), reorder_level=reorder)
        AuditEntry.objects.create(action="Inventory item added", detail=item.name)
        return JsonResponse({"id": item.id, "name": item.name, "category": item.category,
                             "quantity": str(item.quantity), "unit": item.unit,
                             "reorder_level": str(item.reorder_level)}, status=201)
    except (ValueError, InvalidOperation, TypeError):
        return JsonResponse({"error": "Enter a valid item and numeric stock values."}, status=400)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def stone_types(request):
    if request.method == "GET":
        return JsonResponse({"stone_types": [{"id": stone.id, "name": stone.name} for stone in StoneType.objects.all()]})
    try:
        data = _body(request)
        name = str(data.get("name", "")).strip()
        if not name:
            return JsonResponse({"error": "Stone name is required."}, status=400)
        if len(name) > 80:
            return JsonResponse({"error": "Stone name must be 80 characters or fewer."}, status=400)
        if StoneType.objects.filter(name__iexact=name).exists():
            return JsonResponse({"error": "That stone type already exists."}, status=400)
        stone = StoneType.objects.create(name=name)
        AuditEntry.objects.create(action="Stone type added", detail=stone.name)
        return JsonResponse({"stone_type": {"id": stone.id, "name": stone.name}}, status=201)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)


@csrf_exempt
@require_http_methods(["DELETE"])
def delete_stone_type(request, stone_id):
    try:
        stone = StoneType.objects.get(pk=stone_id)
    except StoneType.DoesNotExist:
        return JsonResponse({"error": "Stone type not found."}, status=404)
    name = stone.name
    stone.delete()
    AuditEntry.objects.create(action="Stone type deleted", detail=name)
    return JsonResponse({"deleted": True, "id": stone_id})


def labels(request):
    rows = Casting.objects.filter(pk__in=request.GET.getlist("id"))
    return JsonResponse({"labels": [_casting_data(item) for item in rows]})


@csrf_exempt
@require_http_methods(["GET", "DELETE"])
def audit_log(request):
    if request.method == "DELETE":
        deleted, _ = AuditEntry.objects.all().delete()
        return JsonResponse({"deleted": deleted})
    return JsonResponse({"entries": [{"id": entry.id, "action": entry.action,
        "detail": entry.detail, "created_at": entry.created_at.isoformat()}
        for entry in AuditEntry.objects.all()[:100]]})


@csrf_exempt
@require_http_methods(["DELETE"])
def delete_audit_entry(request, entry_id):
    deleted, _ = AuditEntry.objects.filter(pk=entry_id).delete()
    if not deleted:
        return JsonResponse({"error": "Activity entry not found."}, status=404)
    return JsonResponse({"deleted": True, "id": entry_id})
