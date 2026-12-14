import json
import re
from io import BytesIO
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field, ValidationError
from pypdf import PdfReader
from pypdf.errors import PdfReadError

app = FastAPI(title="SkillBridge private AI service")

MAX_RESUME_BYTES = 5 * 1024 * 1024
MAX_RESUME_PAGES = 50


class TaxonomySkill(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    aliases: list[str] = Field(default_factory=list, max_length=30)


class ExtractedSkill(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    claimedLevel: float = Field(ge=0, le=1)


class ResumeAnalysis(BaseModel):
    skills: list[ExtractedSkill] = Field(max_length=60)


class RoadmapSkill(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    gap: float = Field(ge=0, le=1)
    priorityScore: float = Field(ge=0, allow_inf_nan=False)


class RoadmapRequest(BaseModel):
    role: str = Field(min_length=1, max_length=60)
    weeks: int = Field(ge=4, le=8)
    skills: list[RoadmapSkill] = Field(min_length=1, max_length=60)


class RoadmapStep(BaseModel):
    week: int = Field(ge=1, le=8)
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=1000)
    tasks: list[str] = Field(min_length=1, max_length=8)


class RoadmapResponse(BaseModel):
    steps: list[RoadmapStep] = Field(min_length=1, max_length=8)


def _level_from_context(text: str, start: int, end: int) -> float:
    prefix = text[max(0, start - 80):start].lower()
    suffix = text[end:min(len(text), end + 32)].lower()
    explicit_suffix = re.match(
        r"\s*(?:[:,-]\s*)?(expert|advanced|proficient|intermediate|beginner|basic|familiar)\b",
        suffix,
    )
    context = f"{prefix} {explicit_suffix.group(1) if explicit_suffix else ''}"
    if re.search(r"\b(expert|advanced|proficient|expertise)\b", context):
        return 0.85
    if re.search(r"\b(intermediate|working knowledge|hands-on|experience)\b", context):
        return 0.65
    if re.search(r"\b(beginner|basic|familiar)\b", context):
        return 0.4
    return 0.5


def _find_skills(text: str, taxonomy: list[TaxonomySkill]) -> list[ExtractedSkill]:
    extracted: list[ExtractedSkill] = []
    seen: set[str] = set()
    for skill in taxonomy:
        aliases = {skill.name, *skill.aliases}
        matches: list[tuple[int, int]] = []
        for alias in aliases:
            escaped = re.escape(alias.strip())
            if not escaped:
                continue
            matches.extend(
                (match.start(), match.end())
                for match in re.finditer(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", text, re.IGNORECASE)
            )
        if not matches or skill.name.casefold() in seen:
            continue
        start, end = min(matches)
        extracted.append(ExtractedSkill(
            name=skill.name,
            claimedLevel=max(_level_from_context(text, left, right) for left, right in matches),
        ))
        seen.add(skill.name.casefold())
    return extracted


def _roadmap_for(request: RoadmapRequest) -> RoadmapResponse:
    prioritized = sorted(request.skills, key=lambda skill: skill.priorityScore, reverse=True)
    steps: list[RoadmapStep] = []
    actions = [
        ("Learn", "Review core concepts and make concise notes"),
        ("Practice", "Complete focused exercises and explain the key trade-offs"),
        ("Build", "Create a small practical project that demonstrates the skill"),
        ("Verify", "Test the result, document what you learned, and identify remaining gaps"),
    ]
    for index in range(request.weeks):
        skill_index = min(index * len(prioritized) // request.weeks, len(prioritized) - 1)
        skill = prioritized[skill_index]
        action, task = actions[min(index, len(actions) - 1)]
        steps.append(RoadmapStep(
            week=index + 1,
            title=f"{action} {skill.name}",
            description=(
                f"Focus on {skill.name}, currently prioritized for the "
                f"{request.role.replace('_', ' ').lower()} role."
            ),
            tasks=[
                task + f" for {skill.name}.",
                f"Apply {skill.name} in a small role-relevant exercise.",
                f"Record evidence of your {skill.name} progress.",
            ],
        ))
    return RoadmapResponse(steps=steps)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/resume/analyze", response_model=ResumeAnalysis)
async def analyze_resume(
    resume: UploadFile = File(...),
    taxonomy: str = Form(...),
):
    if resume.content_type != "application/pdf":
        raise HTTPException(status_code=415, detail="Only PDF resumes are supported")

    contents = await resume.read(MAX_RESUME_BYTES + 1)
    if len(contents) > MAX_RESUME_BYTES:
        raise HTTPException(status_code=413, detail="Resume exceeds the 5 MB upload limit")
    if not contents.startswith(b"%PDF-"):
        raise HTTPException(status_code=415, detail="The uploaded file is not a valid PDF")

    try:
        reader = PdfReader(BytesIO(contents))
        if reader.is_encrypted:
            raise HTTPException(status_code=422, detail="Encrypted PDFs cannot be analyzed")
        if len(reader.pages) > MAX_RESUME_PAGES:
            raise HTTPException(status_code=413, detail="Resume exceeds the 50 page limit")
        text = "\n".join(page.extract_text() or "" for page in reader.pages).strip()
    except (PdfReadError, ValueError, EOFError) as error:
        raise HTTPException(status_code=422, detail="The PDF could not be read") from error
    if not text:
        raise HTTPException(status_code=422, detail="The PDF contains no extractable text")
    if len(text) > 50_000:
        raise HTTPException(status_code=413, detail="Resume text exceeds the analysis limit")

    try:
        raw_taxonomy: Any = json.loads(taxonomy)
        if not isinstance(raw_taxonomy, list):
            raise ValueError("Taxonomy must be a list")
        canonical_skills = [TaxonomySkill.model_validate(item) for item in raw_taxonomy]
    except (ValueError, ValidationError) as error:
        raise HTTPException(status_code=400, detail="Invalid skill taxonomy") from error

    return ResumeAnalysis(skills=_find_skills(text, canonical_skills))


@app.post("/roadmap/generate", response_model=RoadmapResponse)
async def generate_roadmap(request: RoadmapRequest):
    return _roadmap_for(request)
