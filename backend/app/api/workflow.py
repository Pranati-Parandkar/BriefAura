"""LangGraph workflow execution, checkpoint status, and resumption API router."""

from fastapi import APIRouter, Depends, HTTPException
from app.api.auth import require_user
from app.database.mongo import collections
from app.workflows.brief_graph import build_brief_graph, load_checkpoint, save_checkpoint

router = APIRouter()


@router.post("/{project_id}/run")
async def run_workflow(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    graph = build_brief_graph()
    result = graph.invoke({
        "project_id": project_id,
        "owner_id": user["id"],
        "title": proj.get("title", ""),
        "raw_description": proj.get("rawDescription", ""),
        "documents": proj.get("documents", []),
        "human_approved": False,
        "usage_log": [],
    })
    await save_checkpoint(project_id, user["id"], result)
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
    prior = cp.get("state", {})
    prior.update({
        "answers": payload.get("answers", prior.get("answers", [])),
        "human_approved": bool(payload.get("humanApproved", True)),
    })
    graph = build_brief_graph()
    result = graph.invoke(prior)
    await save_checkpoint(project_id, user["id"], result)
    return {"currentStep": result.get("current_step"), "state": result}
