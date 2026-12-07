from django.contrib.staticfiles.management.commands.runserver import Command as StaticFilesRunserverCommand


class Command(StaticFilesRunserverCommand):
    """Use the app's published port when runserver is started without arguments."""

    default_port = "3001"
