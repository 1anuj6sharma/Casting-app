from django.urls import path

from . import views

urlpatterns = [
    path("auth/login/", views.sign_in, name="dashboard-login"),
    path("auth/status/", views.sign_in_status, name="dashboard-auth-status"),
    path("auth/logout/", views.sign_out, name="dashboard-logout"),
    path("summary/", views.dashboard_summary, name="dashboard-summary"),
    path("castings/", views.castings, name="castings"),
    path("castings/<int:casting_id>/photo/", views.casting_photo, name="casting-photo"),
    path("orders/", views.orders, name="orders"),
    path("orders/<int:order_id>/", views.delete_order, name="order-delete"),
    path("castings/<int:casting_id>/", views.update_casting, name="casting-update"),
    path("inventory/", views.inventory, name="inventory"),
    path("stones/", views.stone_types, name="stone-types"),
    path("stones/<int:stone_id>/", views.delete_stone_type, name="stone-type-delete"),
    path("labels/", views.labels, name="labels"),
    path("audit/", views.audit_log, name="audit-log"),
    path("audit/<int:entry_id>/", views.delete_audit_entry, name="audit-entry-delete"),
]
