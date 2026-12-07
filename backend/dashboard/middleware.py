from django.http import HttpResponse


class LocalFrontendCorsMiddleware:
    """Allow the local Vite development server to call this API."""

    allowed_origins = {"http://localhost:5173", "http://127.0.0.1:5173"}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        origin = request.headers.get("Origin")
        if request.method == "OPTIONS" and request.path.startswith("/api/") and origin in self.allowed_origins:
            response = HttpResponse(status=204)
<<<<<<< HEAD
            response["Access-Control-Allow-Methods"] = "GET, POST, PATCH, OPTIONS"
=======
            response["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS"
>>>>>>> 02957726eb3054b98dcade068a9f58d138c3fa8a
            response["Access-Control-Allow-Headers"] = "Content-Type"
            response["Access-Control-Max-Age"] = "86400"
        else:
            response = self.get_response(request)
        if origin in self.allowed_origins and request.path.startswith("/api/"):
            response["Access-Control-Allow-Origin"] = origin
            response["Vary"] = "Origin"
        return response
