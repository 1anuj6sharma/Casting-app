from django.http import HttpResponse, JsonResponse


class DashboardSessionAuthMiddleware:
    """Require the single configured dashboard login for every API route."""

    public_api_paths = {"/api/auth/login/", "/api/auth/status/"}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (
            request.path.startswith("/api/")
            and request.path not in self.public_api_paths
            and request.method != "OPTIONS"
            and not request.session.get("dashboard_authenticated")
        ):
            return JsonResponse({"error": "Authentication required."}, status=401)
        return self.get_response(request)


class LocalFrontendCorsMiddleware:
    """Allow the local Vite development server to call this API."""

    allowed_origins = {"http://localhost:5173", "http://127.0.0.1:5173"}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        origin = request.headers.get("Origin")
        if request.method == "OPTIONS" and request.path.startswith("/api/") and origin in self.allowed_origins:
            response = HttpResponse(status=204)
            response["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS"
            response["Access-Control-Allow-Headers"] = "Content-Type"
            response["Access-Control-Max-Age"] = "86400"
        else:
            response = self.get_response(request)
        if origin in self.allowed_origins and request.path.startswith("/api/"):
            response["Access-Control-Allow-Origin"] = origin
            response["Access-Control-Allow-Credentials"] = "true"
            response["Vary"] = "Origin"
        return response
