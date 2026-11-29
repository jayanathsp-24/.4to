from datetime import date, datetime, timedelta
from celery import Celery
from sqlalchemy import select
from app.core.config import settings
from app.core.db import SessionLocal
from app.models.models import Notification, Reminder, Space, SpaceMember, SpacePhoto


celery_app = Celery("4to", broker=settings.redis_url, backend=settings.redis_url)
REMINDER_OFFSETS_DAYS = (2, 5, 10)


@celery_app.task(name="thumbnails.process")
def process_photo(photo_id: str, storage_key: str) -> dict[str, str]:
    """Generate derived previews only. The original object is never downloaded/re-encoded."""
    return {"photo_id": photo_id, "status": "queued"}


@celery_app.task(name="export.create")
def create_export(export_id: str, space_id: str) -> dict[str, str]:
    return {"export_id": export_id, "space_id": space_id, "status": "queued"}


@celery_app.task(name="reminders.schedule")
def schedule_reminders() -> dict[str, int | str]:
    """Send post-trip reminders at day +2, +5, +10 to members who shared 0 photos."""
    today = date.today()
    sent_count = 0
    db = SessionLocal()
    try:
        spaces = db.scalars(select(Space).where(Space.status == "active")).all()
        for space in spaces:
            days_since_end = (today - space.end_date).days
            if days_since_end not in REMINDER_OFFSETS_DAYS:
                continue
            kind = f"auto_day_{days_since_end}"
            joined_members = db.scalars(
                select(SpaceMember).where(SpaceMember.space_id == space.id, SpaceMember.status == "joined")
            ).all()
            contributing_ids = set(
                db.scalars(
                    select(SpacePhoto.shared_by).where(
                        SpacePhoto.space_id == space.id, SpacePhoto.removed_at.is_(None)
                    )
                ).all()
            )
            for member in joined_members:
                if member.user_id in contributing_ids:
                    continue
                already_sent = db.scalar(
                    select(Reminder).where(
                        Reminder.space_id == space.id,
                        Reminder.user_id == member.user_id,
                        Reminder.kind == kind,
                    )
                )
                if already_sent:
                    continue
                now = datetime.utcnow()
                db.add(Reminder(space_id=space.id, user_id=member.user_id, kind=kind, scheduled_for=now, sent_at=now))
                db.add(
                    Notification(
                        user_id=member.user_id,
                        type="reminder",
                        payload={"space_id": str(space.id), "space_name": space.name, "day_offset": days_since_end},
                    )
                )
                sent_count += 1
        db.commit()
    finally:
        db.close()
    return {"status": "scheduled", "reminders_sent": sent_count}
