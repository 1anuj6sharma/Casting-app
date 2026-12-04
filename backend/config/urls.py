"""
URL configuration for casting project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from pathlib import Path
import mimetypes

from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import include, path, re_path


FRONTEND_DIST = Path(settings.BASE_DIR).parent / 'frontend' / 'dist'


def dashboard_home(request, asset_path=''):
    """Serve the built dashboard from Django so the UI and API share an origin."""
    if not FRONTEND_DIST.is_dir():
        raise Http404(
            'Dashboard build not found. Run "npm.cmd run build" from the frontend folder.'
        )

    requested_file = (FRONTEND_DIST / asset_path).resolve()
    if FRONTEND_DIST.resolve() not in requested_file.parents and requested_file != FRONTEND_DIST.resolve():
        raise Http404
    if asset_path and requested_file.is_file():
        content_type, _ = mimetypes.guess_type(requested_file)
        response = FileResponse(requested_file.open('rb'), content_type=content_type or 'application/octet-stream')
        response['Cache-Control'] = 'public, max-age=31536000, immutable'
        return response

    index_file = FRONTEND_DIST / 'index.html'
    if not index_file.is_file():
        raise Http404('Dashboard build is incomplete. Rebuild the frontend.')
    return FileResponse(index_file.open('rb'), content_type='text/html')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('dashboard.urls')),
    re_path(r'^(?P<asset_path>.*)$', dashboard_home, name='dashboard-home'),
]
