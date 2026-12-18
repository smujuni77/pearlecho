"""Collections router."""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import access
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Collection, CollectionItem, CulturalObject, User

router = APIRouter(prefix="/collections", tags=["Collections"])


class CollectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)


class CollectionRead(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None = None
    item_count: int = 0


class CollectionItemAdd(BaseModel):
    cultural_object_id: uuid.UUID


@router.get("", response_model=list[CollectionRead])
def list_collections(db: Session = Depends(get_db)):
    collections = db.execute(select(Collection).order_by(Collection.name)).scalars().all()
    result = []
    for c in collections:
        count = db.execute(
            select(func.count())
            .select_from(CollectionItem)
            .where(CollectionItem.collection_id == c.id)
        ).scalar() or 0
        result.append(
            CollectionRead(id=c.id, name=c.name, description=c.description, item_count=count)
        )
    return result


@router.post("", response_model=CollectionRead, status_code=201)
def create_collection(
    payload: CollectionCreate,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = Collection(name=payload.name, description=payload.description)
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return CollectionRead(id=collection.id, name=collection.name, description=collection.description)


@router.post("/{collection_id}/items", response_model=dict, status_code=201)
def add_item(
    collection_id: uuid.UUID,
    payload: CollectionItemAdd,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = db.get(Collection, collection_id)
    if collection is None:
        raise HTTPException(status_code=404, detail="Collection not found")
    obj = db.get(CulturalObject, payload.cultural_object_id)
    if obj is None or not access.can_view(user, obj):
        raise HTTPException(status_code=404, detail="Cultural Object not found")
    existing = db.execute(
        select(CollectionItem).where(
            CollectionItem.collection_id == collection_id,
            CollectionItem.cultural_object_id == payload.cultural_object_id,
        )
    ).scalars().first()
    if existing is not None:
        return {"ok": True, "detail": "Already in collection."}
    db.add(CollectionItem(collection_id=collection_id, cultural_object_id=payload.cultural_object_id))
    db.commit()
    return {"ok": True}
