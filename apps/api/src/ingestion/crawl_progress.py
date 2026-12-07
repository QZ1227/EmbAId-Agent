from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from ..db.models import CrawlIndexJob, CrawlProgress, Document, IngestionSource
from ..db.session import session_scope
from .crawl_errors import INTERNAL_ERROR_MESSAGE


async def reset(session: AsyncSession, source_id: str) -> None:
    await session.execute(delete(CrawlIndexJob).where(CrawlIndexJob.source_id == source_id))
    await session.execute(delete(CrawlProgress).where(CrawlProgress.source_id == source_id))


async def start(session: AsyncSession, source_id: str) -> str | None:
    claimed = await session.execute(
        update(IngestionSource)
        .where(IngestionSource.id == source_id, IngestionSource.status == "pending")
        .values(status="processing", last_error=None)
        .returning(IngestionSource.id)
    )
    if claimed.scalar_one_or_none() is None:
        return None
    await reset(session, source_id)
    run_id = str(uuid4())
    session.add(CrawlProgress(source_id=source_id, run_id=run_id))
    return run_id


async def fetched(run_id: str, pages: int, failed: int, page_error: str | None) -> None:
    async with session_scope() as session:
        await session.execute(
            update(CrawlProgress)
            .where(CrawlProgress.run_id == run_id, CrawlProgress.phase == "crawling")
            .values(pages_fetched=pages, pages_failed=failed, page_error=page_error)
        )


async def start_indexing(
    session: AsyncSession,
    source_id: str,
    run_id: str,
    document_ids: list[str],
) -> None:
    await session.execute(
        update(CrawlProgress)
        .where(CrawlProgress.run_id == run_id)
        .values(phase="indexing", documents_total=len(document_ids))
    )
    session.add_all(
        CrawlIndexJob(source_id=source_id, run_id=run_id, document_id=document_id)
        for document_id in document_ids
    )


async def fail(run_id: str, error: str) -> None:
    async with session_scope() as session:
        updated = await session.execute(
            update(CrawlProgress)
            .where(CrawlProgress.run_id == run_id, CrawlProgress.phase != "finished")
            .values(phase="finished")
            .returning(CrawlProgress.source_id)
        )
        source_id = updated.scalar_one_or_none()
        if source_id is not None:
            await session.execute(
                update(Document)
                .where(
                    Document.status == "pending",
                    Document.id.in_(
                        select(CrawlIndexJob.document_id).where(CrawlIndexJob.run_id == run_id)
                    ),
                )
                .values(status="failed", error=error)
            )
            await session.execute(
                update(IngestionSource)
                .where(IngestionSource.id == source_id)
                .values(status="failed", last_error=error, last_run_at=datetime.now(UTC))
            )


async def document_pending(run_id: str, document_id: str) -> bool:
    async with session_scope() as session:
        receipt = await session.get(CrawlIndexJob, (run_id, document_id))
        if receipt is None or receipt.completed:
            return False
        progress = await session.get(CrawlProgress, receipt.source_id)
        return progress is not None and progress.run_id == run_id and progress.phase == "indexing"


async def document_done(run_id: str, document_id: str, indexed: bool) -> None:
    async with session_scope() as session:
        claimed = await session.execute(
            update(CrawlIndexJob)
            .where(
                CrawlIndexJob.run_id == run_id,
                CrawlIndexJob.document_id == document_id,
                CrawlIndexJob.completed.is_(False),
            )
            .values(completed=True)
            .returning(CrawlIndexJob.source_id)
        )
        source_id = claimed.scalar_one_or_none()
        if source_id is None:
            return

        field = CrawlProgress.documents_indexed if indexed else CrawlProgress.documents_failed
        incremented = await session.execute(
            update(CrawlProgress)
            .where(CrawlProgress.run_id == run_id, CrawlProgress.phase == "indexing")
            .values({field: field + 1})
            .returning(
                CrawlProgress.documents_total,
                CrawlProgress.documents_indexed,
                CrawlProgress.documents_failed,
            )
        )
        counts = incremented.one_or_none()
        if counts is None:
            return
        if not indexed:
            await session.execute(
                update(Document)
                .where(Document.id == document_id, Document.status == "pending")
                .values(status="failed", error=INTERNAL_ERROR_MESSAGE)
            )
        total, indexed_count, failed_count = counts
        if indexed_count + failed_count < total:
            return

        await session.execute(
            update(CrawlProgress).where(CrawlProgress.run_id == run_id).values(phase="finished")
        )
        await session.execute(
            update(IngestionSource)
            .where(IngestionSource.id == source_id)
            .values(
                status="ready" if indexed_count else "failed",
                last_error=None if indexed_count else INTERNAL_ERROR_MESSAGE,
                last_run_at=datetime.now(UTC),
            )
        )
