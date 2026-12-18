"""encrypt creator key escrow and add shared rate limit counters

Revision ID: b7e4c2a91f03
Revises: 29a61a810469
Create Date: 2026-12-18 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'b7e4c2a91f03'
down_revision = '29a61a810469'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'rate_limit_counters',
        sa.Column('key', sa.String(length=255), nullable=False),
        sa.Column('count', sa.Integer(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('key'),
    )
    op.create_index(
        op.f('ix_rate_limit_counters_expires_at'), 'rate_limit_counters', ['expires_at'], unique=False
    )

    # Encrypt any existing plaintext escrow keys before dropping the column.
    op.add_column('creator_key_escrows', sa.Column('encrypted_key', sa.Text(), nullable=True))
    bind = op.get_bind()
    rows = bind.execute(sa.text('SELECT id, key FROM creator_key_escrows')).fetchall()
    if rows:
        from app.core.crypto import encrypt_creator_key

        for row in rows:
            bind.execute(
                sa.text('UPDATE creator_key_escrows SET encrypted_key = :encrypted WHERE id = :id'),
                {'encrypted': encrypt_creator_key(row._mapping['key']), 'id': row._mapping['id']},
            )
    op.alter_column('creator_key_escrows', 'encrypted_key', nullable=False)
    op.drop_column('creator_key_escrows', 'key')


def downgrade() -> None:
    op.add_column('creator_key_escrows', sa.Column('key', sa.Text(), nullable=True))
    bind = op.get_bind()
    rows = bind.execute(sa.text('SELECT id, encrypted_key FROM creator_key_escrows')).fetchall()
    if rows:
        from app.core.crypto import decrypt_creator_key

        for row in rows:
            bind.execute(
                sa.text('UPDATE creator_key_escrows SET key = :plaintext WHERE id = :id'),
                {'plaintext': decrypt_creator_key(row._mapping['encrypted_key']), 'id': row._mapping['id']},
            )
    op.alter_column('creator_key_escrows', 'key', nullable=False)
    op.drop_column('creator_key_escrows', 'encrypted_key')

    op.drop_index(op.f('ix_rate_limit_counters_expires_at'), table_name='rate_limit_counters')
    op.drop_table('rate_limit_counters')
