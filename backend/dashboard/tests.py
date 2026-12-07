<<<<<<< HEAD
from django.test import TestCase

# Create your tests here.
=======
import json
from django.test import TestCase

from .models import Casting, CastingOrder


class OrderCompletionTests(TestCase):
    def setUp(self):
        self.casting = Casting.objects.create(
            design="Lotus Ring",
            gross_weight="10.000",
            stone_count=2,
            stone_weight="0.200",
        )

    def test_order_completion_auto_syncs_casting_status_and_summary(self):
        create_res = self.client.post(
            "/api/orders/",
            data=json.dumps({
                "customer_name": "Meera Jewellers",
                "items": [{"casting_id": self.casting.id, "quantity": 1, "weight_per_piece": "10.000"}],
            }),
            content_type="application/json",
        )
        self.assertEqual(create_res.status_code, 201)
        order_id = create_res.json()["order"]["id"]
        self.assertEqual(create_res.json()["order"]["status"], "Pending")
        self.casting.refresh_from_db()
        self.assertEqual(self.casting.status, "Casting")

        summary_before = self.client.get("/api/summary/").json()["metrics"]
        self.assertEqual(summary_before["total_orders"], 1)
        self.assertEqual(summary_before["pending_orders"], 1)
        self.assertEqual(summary_before["completed_orders"], 0)
        self.assertEqual(summary_before["completed_castings"], 0)

        # Marking order Completed auto-updates casting status to Completed
        patch_res = self.client.patch(
            f"/api/orders/{order_id}/",
            data=json.dumps({"status": "Completed"}),
            content_type="application/json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["order"]["status"], "Completed")
        self.casting.refresh_from_db()
        self.assertEqual(self.casting.status, "Completed")

        summary_after = self.client.get("/api/summary/").json()["metrics"]
        self.assertEqual(summary_after["total_orders"], 1)
        self.assertEqual(summary_after["pending_orders"], 0)
        self.assertEqual(summary_after["completed_orders"], 1)
        self.assertEqual(summary_after["completed_castings"], 1)
        self.assertEqual(summary_after["in_casting"], 0)
        self.assertEqual(CastingOrder.objects.get(pk=order_id).status, "Completed")

        # Marking order back to Pending auto-updates casting status to Casting
        reopen_res = self.client.patch(
            f"/api/orders/{order_id}/",
            data=json.dumps({"status": "Pending"}),
            content_type="application/json",
        )
        self.assertEqual(reopen_res.status_code, 200)
        self.casting.refresh_from_db()
        self.assertEqual(self.casting.status, "Casting")
>>>>>>> 02957726eb3054b98dcade068a9f58d138c3fa8a
