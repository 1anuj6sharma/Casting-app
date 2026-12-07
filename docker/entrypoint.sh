#!/bin/sh
set -eu

mkdir -p "$(dirname "$DJANGO_DB_PATH")"
python manage.py migrate --noinput
<<<<<<< HEAD
exec gunicorn config.wsgi:application --bind 0.0.0.0:3001 --workers 2 --access-logfile - --error-logfile -
=======
exec gunicorn config.wsgi:application --bind 0.0.0.0:3001 --workers 2 --worker-class gthread --threads 4 --access-logfile - --error-logfile -
>>>>>>> 02957726eb3054b98dcade068a9f58d138c3fa8a
