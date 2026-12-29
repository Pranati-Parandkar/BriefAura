"""LangGraph workflow execution, checkpoint status, and resumption API router."""

import asyncio
from fastapi import APIRouter, Depends, HTTPException
from app.api.auth import require_user
from app.core.security import utcnow
from app.database.mongo import collections
from app.workflows.brief_graph import build_brief_graph, load_checkpoint, save_checkpoint

router = APIRouter()


async def _sync_project_from_state(project_id: str, owner_id: str, state: dict) -> None:
    updates: dict = {
        "workflowStep": state.get("current_step", "extract_text"),
        "updatedAt": utcnow().isoformat(),
    }
    mapping = {
        "requirements": "requirements",
        "intent_discovery": "intentDiscovery",
        "intent_nodes": "intentNodes",
        "intent_edges": "intentEdges",
        "questions": "questions",
        "scenarios": "scenarios",
        "alignment": "alignment",
        "blueprint": "blueprint",
    }
    for src_key, dst_key in mapping.items():
        if src_key in state and state[src_key] is not None:
            updates[dst_key] = state[src_key]
    if state.get("blueprint"):
        updates["status"] = "blueprint_ready"
    elif state.get("questions"):
        updates["status"] = "analyzed"
    await collections()["projects"].update_one(
        {"id": project_id, "ownerId": owner_id},
        {"$set": updates},
    )


@router.post("/{project_id}/run")
async def run_workflow(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    graph = build_brief_graph()
    try:
        result = await asyncio.to_thread(
            graph.invoke,
            {
                "project_id": project_id,
                "owner_id": user["id"],
                "title": proj.get("title", ""),
                "raw_description": proj.get("rawDescription", ""),
                "documents": proj.get("documents", []),
                "human_approved": False,
                "usage_log": [],
            },
        )
    except Exception as exc:
        from app.services.groq_service import GroqServiceError
        if isinstance(exc, GroqServiceError):
            raise HTTPException(status_code=exc.status_code, detail=exc.message)
        raise HTTPException(status_code=502, detail="Workflow execution failed. Please try again.")
    await save_checkpoint(project_id, user["id"], result)
    await _sync_project_from_state(project_id, user["id"], result)
    return {"currentStep": result.get("current_step"), "state": result}


@router.get("/{project_id}/status")
async def get_workflow_status(project_id: str, user=Depends(require_user)):
    cp = await load_checkpoint(project_id, user["id"])
    if not cp:
        raise HTTPException(status_code=404, detail="No workflow checkpoint found.")
    return cp


@router.post("/{project_id}/resume")
async def resume_workflow(project_id: str, payload: dict, user=Depends(require_user)):
    cp = await load_checkpoint(project_id, user["id"])
    if not cp:
        raise HTTPException(status_code=404, detail="No checkpoint to resume from.")
    prior = dict(cp.get("state", {}))
    prior.update({
        "answers": payload.get("answers", prior.get("answers", [])),
        "requirements": payload.get("requirements", prior.get("requirements", [])),
        "human_approved": bool(payload.get("humanApproved", True)),
    })
    graph = build_brief_graph()
    try:
        result = await asyncio.to_thread(graph.invoke, prior)
    except Exception as exc:
        from app.services.groq_service import GroqServiceError
        if isinstance(exc, GroqServiceError):
            raise HTTPException(status_code=exc.status_code, detail=exc.message)
        raise HTTPException(status_code=502, detail="Workflow resume failed. Please try again.")
    await save_checkpoint(project_id, user["id"], result)
    await _sync_project_from_state(project_id, user["id"], result)
    return {"currentStep": result.get("current_step"), "state": result}
