from django.urls import path

from . import views

urlpatterns = [
    path("summary/", views.dashboard_summary, name="dashboard-summary"),
    path("castings/", views.castings, name="castings"),
    path("orders/", views.orders, name="orders"),
    path("orders/<int:order_id>/", views.delete_order, name="order-delete"),
    path("castings/<int:casting_id>/", views.update_casting, name="casting-update"),
    path("inventory/", views.inventory, name="inventory"),
    path("stones/", views.stone_types, name="stone-types"),
    path("stones/<int:stone_id>/", views.delete_stone_type, name="stone-type-delete"),
    path("labels/", views.labels, name="labels"),
    path("audit/", views.audit_log, name="audit-log"),
]
