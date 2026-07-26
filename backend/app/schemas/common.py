from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict


T = TypeVar("T")


class APIResponse(BaseModel, Generic[T]):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "success": True,
                "message": "",
                "data": {},
            }
        }
    )

    success: bool = True
    message: str = ""
    data: T


class MessageResponse(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "success": True,
                "message": "API healthy",
            }
        }
    )

    success: bool = True
    message: str


class ErrorResponse(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "success": False,
                "message": "Tracker not found",
                "errors": [],
            }
        }
    )

    success: bool = False
    message: str
    errors: list[dict[str, object]] = []


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)
