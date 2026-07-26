from fastapi import status


class AppException(Exception):
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    message = "Internal server error"

    def __init__(
        self,
        message: str | None = None,
        errors: list[dict[str, object]] | None = None,
    ) -> None:
        self.message = message or self.message
        self.errors = errors or []
        super().__init__(self.message)


# ── Resource exceptions ───────────────────────────────────────────────────────

class AccountNotFound(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    message = "Account not found"


class TrackerNotFound(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    message = "Tracker not found"


class DuplicateAccount(AppException):
    status_code = status.HTTP_409_CONFLICT
    message = "Account already exists"


class ProviderNotFound(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    message = "Provider not found"


class ValidationError(AppException):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    message = "Validation error"


# ── Auth exceptions ───────────────────────────────────────────────────────────

class InvalidCredentials(AppException):
    """Wrong email or password during login."""
    status_code = status.HTTP_401_UNAUTHORIZED
    message = "Invalid email or password"


class InvalidToken(AppException):
    """JWT or opaque token is malformed, expired, or revoked."""
    status_code = status.HTTP_401_UNAUTHORIZED
    message = "Invalid or expired token"


class UserNotFound(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    message = "User not found"


class UserAlreadyExists(AppException):
    status_code = status.HTTP_409_CONFLICT
    message = "An account with this email already exists"


class UserInactive(AppException):
    """Account is disabled."""
    status_code = status.HTTP_403_FORBIDDEN
    message = "This account has been deactivated"


class InvalidEmailDomain(AppException):
    """Email domain is not @antiz.xyz."""
    status_code = status.HTTP_400_BAD_REQUEST
    message = "Only @antiz.xyz email addresses are allowed to register"


class RateLimitExceeded(AppException):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    message = "Too many requests. Please wait and try again."
