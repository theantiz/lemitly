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
