"""Security extension points.

Authentication is intentionally disabled for the MVP. Keep API dependencies
centralized here so JWT verification can be added without changing route logic.
"""


async def get_current_user() -> None:
    return None
