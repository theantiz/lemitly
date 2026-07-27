import logging
import logging.config

from app.core.config import Settings


def configure_logging(settings: Settings) -> None:
    level = str(settings.log_level).upper()
    valid_levels = logging.getLevelNamesMapping()
    if level not in valid_levels:
        import sys
        sys.stderr.write(f"WARNING: Invalid LOG_LEVEL '{settings.log_level}', falling back to 'INFO'.\n")
        level = "INFO"

    logging.config.dictConfig(
        {
            "version": 1,
            "disable_existing_loggers": False,
            "formatters": {
                "default": {
                    "format": "%(asctime)s %(levelname)s [%(name)s] %(message)s",
                }
            },
            "handlers": {
                "console": {
                    "class": "logging.StreamHandler",
                    "formatter": "default",
                }
            },
            "root": {
                "level": level,
                "handlers": ["console"],
            },
        }
    )


logger = logging.getLogger("lemitly")
