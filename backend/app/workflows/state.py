"""Typed shared state for the 10-node BriefAura LangGraph workflow."""

from typing import Any, Dict, List, Optional, TypedDict


class BriefWorkflowState(TypedDict, total=False):
    project_id: str
    owner_id: str
    title: str
    raw_description: str
    documents: List[Dict[str, Any]]
    extracted_text: str
    requirements: List[Dict[str, Any]]
    validation_flags: List[str]
    intent_discovery: Dict[str, Any]
    intent_nodes: List[Dict[str, Any]]
    intent_edges: List[Dict[str, Any]]
    questions: List[Dict[str, Any]]
    answers: List[Dict[str, Any]]
    human_approved: bool
    scenarios: List[Dict[str, Any]]
    selected_scenario_id: Optional[str]
    alignment: List[Dict[str, Any]]
    blueprint: Optional[Dict[str, Any]]
    current_step: str
    usage_log: List[Dict[str, Any]]
    errors: List[str]
