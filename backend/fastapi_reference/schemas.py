"""Pydantic v2 validation schemas for BriefAura FastAPI backend."""

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RequirementCategory(str, Enum):
    confirmed = "confirmed"
    inferred = "inferred"
    missing = "missing"
    conflicting = "conflicting"


class PriorityLevel(str, Enum):
    high = "high"
    medium = "medium"
    low = "low"


class ConfirmationStatus(str, Enum):
    pending = "pending"
    confirmed = "confirmed"
    rejected = "rejected"


class QuestionPriorityBand(str, Enum):
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"


class AlignmentMismatchType(str, Enum):
    matching = "matching"
    missing_feature = "missing_feature"
    technical_misunderstanding = "technical_misunderstanding"
    scope_mismatch = "scope_mismatch"
    integration_gap = "integration_gap"
    unresolved_decision = "unresolved_decision"


class RequirementModel(BaseModel):
    id: str
    projectId: Optional[str] = None
    category: RequirementCategory
    title: str = Field(min_length=2)
    description: str = Field(min_length=2)
    evidence: str = "No direct quotation provided"
    explanation: str = ""
    priority: PriorityLevel = PriorityLevel.medium
    confirmationStatus: ConfirmationStatus = ConfirmationStatus.pending
    vagueTerms: List[str] = Field(default_factory=list)
    contradictionWith: List[str] = Field(default_factory=list)
    origin: str = "ai_extracted"
    updatedAt: Optional[str] = None


class RequirementPatch(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    evidence: Optional[str] = None
    category: Optional[RequirementCategory] = None
    priority: Optional[PriorityLevel] = None
    confirmationStatus: Optional[ConfirmationStatus] = None


class ProjectCreatePayload(BaseModel):
    id: Optional[str] = None
    title: str = Field(min_length=1)
    rawDescription: str = Field(min_length=5)
    clientName: Optional[str] = None
    targetDomain: Optional[str] = None
    documents: List[Dict[str, Any]] = Field(default_factory=list)


class AnswerSubmissionPayload(BaseModel):
    answers: List[Dict[str, Any]]
    mode: str = "integrate"


class BlueprintPatch(BaseModel):
    projectTitle: Optional[str] = None
    executiveSummary: Optional[str] = None
    problemStatement: Optional[str] = None
    functionalRequirements: Optional[List[str]] = None
    nonFunctionalRequirements: Optional[List[str]] = None
    scopeIn: Optional[List[str]] = None
    scopeOut: Optional[List[str]] = None
    constraintsAndDependencies: Optional[List[str]] = None
    acceptanceCriteria: Optional[List[str]] = None
    unresolvedQuestions: Optional[List[str]] = None
