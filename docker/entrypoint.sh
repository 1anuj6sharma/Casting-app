#!/bin/sh
set -eu

mkdir -p "$(dirname "$DJANGO_DB_PATH")"
python manage.py migrate --noinput
exec gunicorn config.wsgi:application --bind 0.0.0.0:3001 --workers 2 --access-logfile - --error-logfile -
