from datetime import datetime, timedelta

from app.utils.datetime import ensure_aware_utc, utc_now


READY = "READY"
COOLDOWN = "COOLDOWN"


def calculate_status(restore_at: datetime | None, now: datetime | None = None) -> str:
    if restore_at is None:
        return READY
    current = now or utc_now()
    return COOLDOWN if current < ensure_aware_utc(restore_at) else READY


def calculate_remaining_seconds(
    restore_at: datetime | None,
    now: datetime | None = None,
) -> int:
    if restore_at is None:
        return 0
    current = now or utc_now()
    remaining = ensure_aware_utc(restore_at) - current
    return max(0, int(remaining.total_seconds()))


def calculate_progress_percentage(
    last_limit_hit_at: datetime | None,
    restore_at: datetime | None,
    cooldown_days: int,
    now: datetime | None = None,
) -> float:
    if last_limit_hit_at is None or restore_at is None:
        return 0

    current = now or utc_now()
    started = ensure_aware_utc(last_limit_hit_at)
    total = timedelta(days=cooldown_days).total_seconds()
    if total <= 0:
        return 100

    elapsed = (current - started).total_seconds()
    progress = (elapsed / total) * 100
    return round(min(100, max(0, progress)), 2)
