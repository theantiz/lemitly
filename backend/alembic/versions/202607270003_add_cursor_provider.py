"""add cursor provider and backfill trackers

Revision ID: 202607270003
Revises: 202607270002
Create Date: 2026-07-27 00:03:00.000000
"""
from typing import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "202607270003"
down_revision: str | None = "202607270002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            INSERT INTO providers (id, name, slug, cooldown_days, logo, brand_color, website, created_at, updated_at)
            SELECT gen_random_uuid(), 'Cursor Free tier', 'cursor', 31, '', '#171717', NULL, now(), now()
            WHERE NOT EXISTS (SELECT 1 FROM providers WHERE slug = 'cursor')
            """
        )
    )
    conn.execute(
        sa.text(
            """
            INSERT INTO trackers (id, account_id, provider_id, last_limit_hit_at, restore_at, created_at, updated_at)
            SELECT gen_random_uuid(), a.id, p.id, NULL, NULL, now(), now()
            FROM accounts a
            CROSS JOIN providers p
            WHERE p.slug = 'cursor'
              AND NOT EXISTS (
                SELECT 1
                FROM trackers t
                WHERE t.account_id = a.id
                  AND t.provider_id = p.id
              )
            """
        )
    )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            DELETE FROM trackers
            WHERE provider_id IN (SELECT id FROM providers WHERE slug = 'cursor')
            """
        )
    )
    conn.execute(sa.text("DELETE FROM providers WHERE slug = 'cursor'"))
