import asyncio
from collections.abc import AsyncGenerator, Generator
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.database import Base, get_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.provider import Provider
from app.models.user import User


class TestSession(AsyncSession):
    test_user: User
    other_user: User


@pytest.fixture(scope="session")
def event_loop() -> Generator[asyncio.AbstractEventLoop, None, None]:
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture()
async def db_session() -> AsyncGenerator[TestSession, None]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    session_factory = async_sessionmaker(
        engine,
        class_=TestSession,
        expire_on_commit=False,
    )
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with session_factory() as session:
        test_user = User(
            id=uuid4(),
            email="test@antiz.xyz",
            password_hash=hash_password("secure-password"),
            is_active=True,
            is_verified=True,
        )
        other_user = User(
            id=uuid4(),
            email="other@antiz.xyz",
            password_hash=hash_password("secure-password"),
            is_active=True,
            is_verified=True,
        )
        session.add_all(
            [
                test_user,
                other_user,
                Provider(
                    name="OpenAI Codex Free tier",
                    slug="codex",
                    cooldown_days=30,
                    logo="",
                    brand_color="#3B82F6",
                ),
                Provider(
                    name="Antigravity Free tier",
                    slug="antigravity",
                    cooldown_days=7,
                    logo="",
                    brand_color="#8B5CF6",
                ),
                Provider(
                    name="Cursor Free tier",
                    slug="cursor",
                    cooldown_days=31,
                    logo="",
                    brand_color="#171717",
                ),
            ]
        )
        await session.commit()

        session.test_user = test_user
        session.other_user = other_user
        yield session

    await engine.dispose()


@pytest.fixture()
async def api_client(db_session: TestSession) -> AsyncGenerator[AsyncClient, None]:
    async def override_get_db() -> AsyncGenerator[TestSession, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()


@pytest.fixture()
def test_user(db_session: TestSession) -> User:
    return db_session.test_user


@pytest.fixture()
def other_user(db_session: TestSession) -> User:
    return db_session.other_user


@pytest.fixture()
def auth_headers(test_user: User) -> dict[str, str]:
    token = create_access_token(test_user.id)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def other_user_headers(other_user: User) -> dict[str, str]:
    token = create_access_token(other_user.id)
    return {"Authorization": f"Bearer {token}"}
